import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {agentDefinitions,authorizeAgent,canonicalEndpoint,detectAgents,updateConfig,validateEndpoint,writeConfig} from './bin/qualyfood-mcp.ts';

test('Codex plugin uses supported Agent Plugins HTTP fields',async()=>{
  const file=new URL('./plugins/codex/mcp.json',import.meta.url);
  const config=JSON.parse(await fs.readFile(file,'utf8'));
  assert.equal(config.$schema,'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json');
  const server=config.mcpServers.qualyfood;
  assert.equal(server.type,'streamable-http');
  assert.equal(server.url,'https://qualy.food/mcp');
  // Codex 0.177.4 rejects unknown fields, including per-server extensions.
  assert.deepEqual(Object.keys(server).filter(key=>!['type','url','headers'].includes(key)),[]);
});

test('updates each supported config without removing unrelated servers',()=>{
  const endpoint='https://qualy.food/mcp',auth='Basic cXVhbHlmb29kOnRlc3Q=';
  const toml=updateConfig('[mcp_servers.other]\nurl = \"https://other/mcp\"\n','codex',endpoint,auth);
  assert.match(toml,/mcp_servers\.other/);assert.match(toml,/mcp_servers\.qualyfood/);assert.match(toml,/http_headers/);
  const claude=JSON.parse(updateConfig('{\"mcpServers\":{\"other\":{\"type\":\"http\",\"url\":\"https://other\"}}}','claude',endpoint));
  assert.equal(claude.mcpServers.other.url,'https://other');assert.equal(claude.mcpServers.qualyfood.url,endpoint);
  const hermes=updateConfig('mcp_servers:\n  other:\n    url: https://other/mcp\n','hermes',endpoint);
  assert.match(hermes,/other/);assert.match(hermes,/qualyfood/);
});

test('rejects unsafe endpoint schemes and credentials',()=>{
  assert.throws(()=>validateEndpoint('http://qualy.food/mcp'),/HTTPS/);
  assert.throws(()=>validateEndpoint('https://user:pass@qualy.food/mcp'),/credenciais/);
  assert.equal(validateEndpoint('http://127.0.0.1:3001/mcp'),'http://127.0.0.1:3001/mcp');
});

test('uses canonical discovery address for loopback aliases only',()=>{
  assert.equal(canonicalEndpoint('http://127.0.0.1:3001/mcp','http://localhost:3001/mcp'),'http://localhost:3001/mcp');
  assert.throws(()=>canonicalEndpoint('http://127.0.0.1:3001/mcp','http://localhost:3002/mcp'),/outro endpoint/);
  assert.throws(()=>canonicalEndpoint('https://qualy.food/mcp','https://other.example/mcp'),/outro endpoint/);
});

test('writes atomically, creates a backup, and is idempotent',async()=>{
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'qualyfood-mcp-'));const file=path.join(directory,'config.json');
  assert.equal(await writeConfig(file,'{\"old\":true}\n'),true);
  assert.equal(await writeConfig(file,'{\"new\":true}\n'),true);
  assert.equal(await writeConfig(file,'{\"new\":true}\n'),false);
  assert.equal((await fs.readFile(file,'utf8')).trim(),'{\"new\":true}');
  const files=await fs.readdir(directory);assert.equal(files.filter(name=>name.startsWith('config.json.bak.')).length,1);
});

test('starts native OAuth login after installation when agent supports it',async()=>{
  const calls: [string,string[]][]=[];const logs: string[]=[];const run=async(command:string,args:string[]):Promise<void>=>{calls.push([command,args])};
  assert.equal(await authorizeAgent('codex',{run,log:message=>logs.push(message)}),'authorized');
  assert.deepEqual(calls,[['codex',['mcp','login','qualyfood']]]);
  assert.match(logs.join('\n'),/janela do navegador/);
  assert.equal(await authorizeAgent('antigravity',{run,log:message=>logs.push(message)}),'pending');
});

test('reports OAuth login failure with actionable command',async()=>{
  await assert.rejects(authorizeAgent('claude',{run:async()=>{throw new Error('fail')}}),/claude mcp login qualyfood/);
});

test('detects installed agent configs and executable commands',async()=>{
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'qualyfood-agents-'));
  await fs.mkdir(path.dirname(agentDefinitions(home).codex.file),{recursive:true});
  await fs.mkdir(path.dirname(agentDefinitions(home).hermes.file),{recursive:true});
  const bin=await fs.mkdtemp(path.join(os.tmpdir(),'qualyfood-bin-'));
  const claude=path.join(bin,process.platform==='win32'?'claude.exe':'claude'); await fs.writeFile(claude,''); if(process.platform!=='win32')await fs.chmod(claude,0o755);
  const detected=await detectAgents(home,{env:{PATH:bin},platform:process.platform});
  assert.ok(detected.includes('codex')); assert.ok(detected.includes('hermes')); assert.ok(detected.includes('claude'));
  assert.equal(detected.includes('antigravity'),false);
});

