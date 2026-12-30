#!/usr/bin/env node
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import * as TOML from '@iarna/toml';
import {parseDocument} from 'yaml';
import {createInterface} from 'node:readline/promises';
import {cancel,intro,isCancel,multiselect,note,outro} from '@clack/prompts';

type AgentKey = 'codex' | 'claude' | 'hermes' | 'antigravity';
type AgentDefinition = {label:string; file:string; kind:'toml'|'json'|'yaml'; directory:string};
type AgentDefinitions = Record<AgentKey, AgentDefinition>;
type JsonValue = null | boolean | number | string | JsonValue[] | {[key:string]:JsonValue};
type JsonObject = {[key:string]:JsonValue};
type RunCommand = (command:string,args:string[]) => Promise<void>;
type Log = (message:string) => void;
type NodeError = NodeJS.ErrnoException;
const asNodeError = (error:unknown):NodeError => error instanceof Error ? error as NodeError : new Error(String(error));

const NAME='qualyfood';
export function agentDefinitions(home:string):AgentDefinitions{return {
  codex:{label:'Codex',file:path.join(home,'.codex','config.toml'),kind:'toml',directory:path.join(home,'.codex')},
  claude:{label:'Claude Code',file:path.join(home,'.claude.json'),kind:'json',directory:path.join(home,'.claude')},
  hermes:{label:'Hermes',file:path.join(home,'.hermes','config.yaml'),kind:'yaml',directory:path.join(home,'.hermes')},
  antigravity:{label:'Antigravity',file:path.join(home,'.gemini','config','mcp_config.json'),kind:'json',directory:path.join(home,'.gemini','config')},
}}
export function validateEndpoint(value:string):string{const url=new URL(value);if(url.username||url.password||url.search||url.hash)throw new Error('URL do MCP não pode conter credenciais, query ou fragmento.');if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw new Error('Use HTTPS; HTTP é permitido somente em localhost.');return url.href}
export function canonicalEndpoint(endpoint:string,resource:string):string{
  const requested=new URL(validateEndpoint(endpoint)),canonical=new URL(validateEndpoint(resource));
  if(requested.href.replace(/\/$/,'')===canonical.href.replace(/\/$/,''))return canonical.href;
  const loopback=new Set(['localhost','127.0.0.1','[::1]']);
  if(requested.protocol==='http:'&&canonical.protocol==='http:'&&loopback.has(requested.hostname)&&loopback.has(canonical.hostname)&&requested.port===canonical.port&&requested.pathname===canonical.pathname)return canonical.href;
  throw new Error(`O servidor publica outro endpoint MCP: ${canonical.href}. Confira MCP_PUBLIC_URL.`);
}
async function discoverEndpoint(endpoint:string):Promise<string>{
  const metadata=await fetch(`${new URL(endpoint).origin}/.well-known/oauth-protected-resource`,{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!metadata.ok)return endpoint;
  const data=await metadata.json() as {resource:string};return canonicalEndpoint(endpoint,data.resource);
}
const exists=async(file:string):Promise<boolean>=>{try{await fs.access(file);return true}catch(error){const nodeError=asNodeError(error);if(nodeError.code==='ENOENT')return false;throw error}};

export async function detectAgents(home:string,{env=process.env,platform=process.platform}:{env?:NodeJS.ProcessEnv;platform?:NodeJS.Platform}={}):Promise<AgentKey[]>{
  const definitions=agentDefinitions(home),windows=platform==='win32';
  const pathValue=Object.entries(env).find(([key])=>key.toUpperCase()==='PATH')?.[1]||'';
  const paths=pathValue.split(windows?';':':').filter(Boolean).map(directory=>directory.replace(/^"|"$/g,''));
  const extensions=windows?[...(env.PATHEXT||'.COM;.EXE;.BAT;.CMD').split(';'),'.PS1']:[''];
  const commands:Record<AgentKey,string[]>={codex:['codex'],claude:['claude'],hermes:['hermes'],antigravity:['antigravity','gemini']};
  const found=await Promise.all((Object.entries(definitions) as [AgentKey,AgentDefinition][]).map(async([key,agent])=>{
    if(await exists(agent.file)||await exists(agent.directory))return key;
    for(const command of commands[key]||[key])for(const directory of paths)for(const extension of extensions){
      const file=path.join(directory,command+extension.toLowerCase());
      try{if((await fs.stat(file)).isFile()){await fs.access(file,windows?constants.F_OK:constants.X_OK);return key;}}catch(error){const nodeError=asNodeError(error);if(!['ENOENT','ENOTDIR','EACCES'].includes(nodeError.code||''))throw error;}
    }
    return null;
  }));
  return found.filter((key):key is AgentKey=>key!==null);
}

export async function chooseAgents(definitions:AgentDefinitions,detected:AgentKey[]):Promise<AgentKey[]|null>{
  intro('Qualy.food | Conectar agentes');
  note('Setas: navegar · Espaço: marcar/desmarcar · Enter: confirmar\nCtrl+C: cancelar. Agentes detectados já estão marcados.','Selecione os agentes');
  const chosen=await multiselect({
    message:'Em quais agentes deseja conectar a Qualy.food?',
    options:(Object.entries(definitions) as [AgentKey,AgentDefinition][]).map(([value,agent])=>({value,label:agent.label,hint:`${detected.includes(value)?'Detectado':'Não detectado'} · ${agent.file}`})),
    initialValues:detected,required:false,showInstructions:false,
  });
  if(isCancel(chosen)||!chosen.length){cancel('Instalação cancelada. Nenhuma configuração foi alterada.');return null;}
  return chosen as AgentKey[];
}

export function updateConfig(text:string,key:AgentKey,endpoint:string,authorization?:string,remove=false):string{
  const headers=authorization?{Authorization:authorization}:undefined;
  if(key==='hermes'){
    const document=parseDocument(text||'{}');if(document.errors.length)throw new Error('YAML inválido; configuração preservada.');
    if(remove)document.deleteIn(['mcp_servers',NAME]);else document.setIn(['mcp_servers',NAME],{url:endpoint,...(headers?{headers}:{auth:'oauth'})});return String(document);
  }
  const data=key==='codex'?TOML.parse(text||''):JSON.parse(text||'{}');if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Configuração deve ser um objeto.');
  const root=key==='codex'?'mcp_servers':'mcpServers';if(data[root]&&(typeof data[root]!=='object'||Array.isArray(data[root])))throw new Error(`${root} deve ser um mapa.`);
  data[root]??={};if(remove)delete data[root][NAME];else data[root][NAME]=key==='codex'?{url:endpoint,...(headers?{http_headers:headers}:{})}:{...(key==='antigravity'?{serverUrl:endpoint}:{type:'http',url:endpoint}),...(headers?{headers}:{})};
  return key==='codex'?TOML.stringify(data):`${JSON.stringify(data,null,2)}\n`;
}
export async function writeConfig(file:string,content:string):Promise<boolean>{
  await fs.mkdir(path.dirname(file),{recursive:true});const previous=await fs.readFile(file,'utf8').catch(error=>{if(error.code==='ENOENT')return null;throw error});
  if(previous===content)return false;
  if(previous!==null){const backup=`${file}.bak.${Date.now()}.${process.pid}`;await fs.writeFile(backup,previous,{flag:'wx',mode:0o600})}
  const temporary=`${file}.${process.pid}.tmp`;try{await fs.writeFile(temporary,content,{flag:'wx',mode:0o600});await fs.rename(temporary,file);await fs.chmod(file,0o600)}finally{await fs.unlink(temporary).catch(()=>{})}return true;
}
async function readSecret(){
  if(process.env.QUALYFOOD_MCP_TOKEN)return process.env.QUALYFOOD_MCP_TOKEN.trim();
  const input=process.stdin,output=process.stdout;if(!input.isTTY)throw new Error('Defina QUALYFOOD_MCP_EMAIL e QUALYFOOD_MCP_TOKEN ou use um terminal interativo.');
  output.write('Token Basic: ');input.setRawMode(true);input.resume();return await new Promise((resolve,reject)=>{let value='';const onData=(chunk:Buffer|string)=>{for(const char of String(chunk)){if(char==='\r'||char==='\n'){input.setRawMode(false);input.pause();input.off('data',onData);output.write('\n');resolve(value.trim());return}if(char==='\u0003'){input.setRawMode(false);input.pause();input.off('data',onData);output.write('\n');reject(new Error('Operação cancelada.'));return}if(char==='\u007f'||char==='\b')value=value.slice(0,-1);else if(char>=' ')value+=char}};input.on('data',onData)})
}
async function responseJson(response:Response):Promise<JsonObject>{const text=await response.text();if(response.headers.get('content-type')?.includes('text/event-stream')){for(const line of text.split(/\r?\n/))if(line.startsWith('data:')){try{const value=JSON.parse(line.slice(5)) as JsonObject;if(value.id!==undefined)return value}catch{}}throw new Error('Resposta MCP SSE inválida.')}return JSON.parse(text)}
export async function probe(endpoint:string,authorization?:string):Promise<string>{
  const headers={Accept:'application/json, text/event-stream','Content-Type':'application/json',...(authorization?{Authorization:authorization}:{})};const post=(body:JsonObject,extra:Record<string,string>={})=>fetch(endpoint,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body),signal:AbortSignal.timeout(8000),redirect:'error'});
  const response=await post({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'qualyfood-mcp-installer',version:'0.1.0'}}});
  if(response.status===401&&!authorization){const origin=new URL(endpoint).origin;const metadata=await fetch(`${origin}/.well-known/oauth-protected-resource`,{signal:AbortSignal.timeout(8000),redirect:'error'});if(!metadata.ok)throw new Error('Endpoint exige autenticação, mas não publicou discovery OAuth.');const data=await metadata.json() as {resource:string};endpoint=canonicalEndpoint(endpoint,data.resource);return 'OAuth disponível; endpoint descoberto.'}
  if(!response.ok)throw new Error(`Handshake MCP respondeu HTTP ${response.status}.`);const initialize=await responseJson(response);const initializeResult=initialize.result as JsonObject|undefined;if(initialize.error||!initializeResult?.capabilities)throw new Error('Handshake MCP inválido.');const session=response.headers.get('mcp-session-id'),extra={'MCP-Protocol-Version':String(initializeResult.protocolVersion||'2025-11-25'),...(session?{'Mcp-Session-Id':session}:{})};
  const notification=await post({jsonrpc:'2.0',method:'notifications/initialized'},extra);if(!notification.ok)throw new Error(`Inicialização MCP respondeu HTTP ${notification.status}.`);const listed=await post({jsonrpc:'2.0',id:2,method:'tools/list',params:{}},extra);if(!listed.ok)throw new Error(`tools/list respondeu HTTP ${listed.status}.`);const tools=await responseJson(listed);const toolResult=tools.result as JsonObject|undefined;const toolList=toolResult?.tools;if(!Array.isArray(toolList))throw new Error('tools/list inválido.');return `Conexão validada: ${toolList.length} tools.`;
}
export function runCommand(command:string,args:string[],{spawnImpl=spawn}:{spawnImpl?:typeof spawn}={}):Promise<void>{
  return new Promise<void>((resolve,reject)=>{
    const windows=process.platform==='win32';
    const executable=windows?'cmd.exe':command;
    const commandArgs=windows?['/d','/s','/c',[command,...args].map(value=>/[^\w@%+=:,./-]/.test(value)?`"${String(value).replaceAll('"','""')}"`:value).join(' ')]:args;
    const child=spawnImpl(executable,commandArgs,{stdio:'inherit',shell:false,windowsHide:false});
    child.once('error',reject);child.once('exit',(code,signal)=>code===0?resolve():reject(new Error(`${command} falhou${signal?` (${signal})`:''} (${code ?? 'sem código'}).`)));
  });
}
export async function authorizeAgent(key:AgentKey,{run=runCommand,log=console.log}:{run?:RunCommand;log?:Log}={}):Promise<'authorized'|'pending'>{
  const commands:Partial<Record<AgentKey,[string,string[]]>>={codex:['codex',['mcp','login',NAME]],claude:['claude',['mcp','login',NAME]],hermes:['hermes',['mcp','login',NAME]]};
  const entry=commands[key];
  if(!entry){log(`Autorização pendente: abra ${key} e autorize o MCP Qualy.food nas configurações do agente.`);return 'pending';}
  log(`Iniciando login OAuth do ${key}. Conclua a autorização na janela do navegador.`);
  try{await run(entry[0],entry[1]);log(`OAuth autorizado: ${key}.`);return 'authorized';}
  catch(error){throw new Error(`Configuração salva, mas o login OAuth do ${key} não foi concluído. Execute: ${entry[0]} ${entry[1].join(' ')}`);}
}
export async function main(argv:string[]=process.argv.slice(2),{runLogin=runCommand,log=console.log,pickAgents=chooseAgents,interactive=Boolean(process.stdin.isTTY&&process.stdout.isTTY)}:{runLogin?:RunCommand;log?:Log;pickAgents?:typeof chooseAgents;interactive?:boolean}={}):Promise<void>{
  const command=argv[0]||'install',option=(name:string):string|null=>{const at=argv.indexOf(name);if(at<0)return null;const value=argv[at+1];if(!value||value.startsWith('--'))throw new Error(`Informe um valor para ${name}.`);return value;};
  if(!['install','status','uninstall','validate'].includes(command))throw new Error('Use install, status, uninstall ou validate.');
  const home=process.env.QUALYFOOD_INSTALL_HOME||os.homedir(),definitions=agentDefinitions(home),requested=option('--agent');
  let endpoint=validateEndpoint(option('--endpoint')||process.env.QUALYFOOD_MCP_ENDPOINT||'https://qualy.food/mcp');
  let keys:string[]=requested?[...new Set(requested.split(',').map(value=>value.trim()))]:[];
  const interactiveSelection=command==='install'&&!requested&&!argv.includes('--yes')&&interactive;
  if(command!=='validate'){
    if(command==='install'&&!requested&&!argv.includes('--yes')&&!interactive)throw new Error('Seleção interativa indisponível. Use --agent codex,claude,hermes,antigravity ou --yes para aceitar os agentes detectados.');
    if(!requested){
      const detected=await detectAgents(home);
      const picked=interactiveSelection?await pickAgents(definitions,detected):detected;
      if(picked===null)return;
      keys=picked;
    }
    for(const key of keys)if(!Object.hasOwn(definitions,key))throw new Error(`Agente desconhecido: ${key}. Use codex,claude,hermes ou antigravity.`);
    if(!keys.length)throw new Error('Nenhum agente selecionado. Use --agent codex,claude,hermes ou antigravity.');
  }
  const selected=(Object.entries(definitions) as [AgentKey,AgentDefinition][]).filter(([key])=>keys.includes(key));
  if(command==='install'||command==='validate')endpoint=await discoverEndpoint(endpoint);
  let authorization;if(argv.includes('--basic')){
    let email=option('--email')||process.env.QUALYFOOD_MCP_EMAIL;
    if(!email&&process.stdin.isTTY){const prompt=createInterface({input:process.stdin,output:process.stdout});try{email=await prompt.question('E-mail da sua conta Qualy.food: ')}finally{prompt.close()}}
    email=String(email||'').trim().toLowerCase();
    if(!/^[^\s@:]+@[^\s@:]+\.[^\s@:]+$/.test(email))throw new Error('Informe seu e-mail com --email ou QUALYFOOD_MCP_EMAIL.');
    const token=await readSecret();if(!token)throw new Error('Token MCP obrigatório.');
    authorization=`Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`;
  }
  if(command==='validate'){log(await probe(endpoint,authorization));return;}
  if(command==='status'){for(const [,agent] of selected)log(`${agent.label}: ${await exists(agent.file)?'configuração encontrada':'não configurado'}`);return;}
  if(command==='install')log(await probe(endpoint,authorization));
  const planned=[];
  for(const [key,agent] of selected){const text=await fs.readFile(agent.file,'utf8').catch(error=>{const nodeError=asNodeError(error);if(nodeError.code==='ENOENT')return '';throw error});planned.push({agent,content:updateConfig(text,key,endpoint,authorization,command==='uninstall')});}
  for(const {agent,content} of planned){const changed=await writeConfig(agent.file,content);log(`${changed?(command==='uninstall'?'Removido':'Configurado'):'Sem alteração'}: ${agent.label}`);}
  if(command==='install'&&!authorization&&!argv.includes('--no-login')){
    const failures:string[]=[];
    for(const [key] of selected){try{await authorizeAgent(key,{run:runLogin,log});}catch(error){failures.push(asNodeError(error).message);}}
    if(failures.length)throw new Error(failures.join('\n'));
  }
  if(command==='install'&&argv.includes('--no-login'))log('Configuração salva. Autorização OAuth pendente: conecte o servidor no agente ou execute o comando de login do agente.');
  if(interactiveSelection)outro('Configuração concluída. Autorizações pendentes devem ser concluídas no respectivo agente.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(error=>{console.error(`Qualy.food MCP: ${error.message}`);process.exitCode=1});
