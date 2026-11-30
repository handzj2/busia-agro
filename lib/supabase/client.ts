/* Small browser-side Supabase REST client. Keeps this site dependency-light while
 * using Supabase Auth, PostgREST and Storage with the project's RLS policies. */
type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } };
type Result<T=any> = { data: T; error: { message: string } | null };
const SESSION_KEY = 'busia-supabase-session';

class Query implements PromiseLike<Result<any>> {
  private method = 'GET'; private payload: any; private params = new URLSearchParams(); private single = false;
  constructor(private client: BrowserSupabaseClient, private table: string) {}
  select(columns='*') { this.params.set('select', columns); return this; }
  eq(column: string, value: unknown) { this.params.append(column, `eq.${String(value)}`); return this; }
  order(column: string, options?: {ascending?: boolean}) { this.params.set('order', `${column}.${options?.ascending===false?'desc':'asc'}`); return this; }
  limit(count: number) { this.params.set('limit', String(count)); return this; }
  maybeSingle() { this.single = true; return this; }
  insert(payload: any) { this.method='POST'; this.payload=payload; return this; }
  update(payload: any) { this.method='PATCH'; this.payload=payload; return this; }
  delete() { this.method='DELETE'; return this; }
  async execute(): Promise<Result<any>> {
    try {
      const result = await this.client.request(`/rest/v1/${this.table}?${this.params.toString()}`, { method:this.method, body:this.payload, prefer:this.method==='GET'?'':'return=representation' });
      if (this.single) return { data:Array.isArray(result)?result[0]??null:result, error:null };
      return { data:result, error:null };
    } catch (error) { return { data:null, error:{message:error instanceof Error?error.message:'Database request failed'} }; }
  }
  then<TResult1 = Result<any>, TResult2 = never>(onfulfilled?: ((value: Result<any>) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null): PromiseLike<TResult1 | TResult2> { return this.execute().then(onfulfilled,onrejected); }
}

class BrowserSupabaseClient {
  private url: string; private key: string;
  constructor() { this.url=(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/$/,''); this.key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||''; }
  private ensureConfigured(){if(!this.url||!this.key)throw new Error('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');}
  private session(): Session|null { try { const raw=sessionStorage.getItem(SESSION_KEY); return raw?JSON.parse(raw) as Session:null; } catch { return null; } }
  private save(session: Session|null) { if(session)sessionStorage.setItem(SESSION_KEY,JSON.stringify(session));else sessionStorage.removeItem(SESSION_KEY); }
  private async refresh(session:Session):Promise<Session> { this.ensureConfigured(); const response=await fetch(`${this.url}/auth/v1/token?grant_type=refresh_token`,{method:'POST',headers:{'Content-Type':'application/json',apikey:this.key},body:JSON.stringify({refresh_token:session.refresh_token})});const body=await response.json();if(!response.ok)throw new Error(body.msg||body.message||'Session expired. Please sign in again.');const next={...body,expires_at:Math.floor(Date.now()/1000)+(body.expires_in||3600)} as Session;this.save(next);return next; }
  async getSession():Promise<{data:{session:Session|null}}>{if(!this.url||!this.key)return {data:{session:null}};let session=this.session();if(session&&session.expires_at&&session.expires_at<Date.now()/1000+60){try{session=await this.refresh(session);}catch{this.save(null);session=null;}}return {data:{session}};}
  auth={
    getSession:()=>this.getSession(),
    signInWithPassword:async({email,password}:{email:string;password:string})=>{try{this.ensureConfigured();const response=await fetch(`${this.url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{'Content-Type':'application/json',apikey:this.key},body:JSON.stringify({email,password})});const body=await response.json();if(!response.ok)throw new Error(body.msg||body.message||'Invalid email or password.');this.save({...body,expires_at:Math.floor(Date.now()/1000)+(body.expires_in||3600)});return {data:body,error:null};}catch(error){return {data:null,error:{message:error instanceof Error?error.message:'Sign in failed'}};}},
    signOut:async()=>{const session=this.session();if(session)await fetch(`${this.url}/auth/v1/logout`,{method:'POST',headers:{apikey:this.key,Authorization:`Bearer ${session.access_token}`}}).catch(()=>{});this.save(null);return {error:null};}
  };
  async request(path:string,options:{method?:string;body?:any;prefer?:string}={}){this.ensureConfigured();const {data:{session}}=await this.getSession();const headers:Record<string,string>={apikey:this.key,Authorization:`Bearer ${session?.access_token||this.key}`,Accept:'application/json'};if(options.body!==undefined)headers['Content-Type']='application/json';if(options.prefer)headers.Prefer=options.prefer;const response=await fetch(`${this.url}${path}`,{method:options.method||'GET',headers,body:options.body===undefined?undefined:JSON.stringify(options.body)});const text=await response.text();const body=text?JSON.parse(text):null;if(!response.ok)throw new Error(body?.message||body?.hint||body?.details||`Supabase request failed (${response.status})`);return body;}
  from(table:string){return new Query(this,table);}
  storage={from:(bucket:string)=>({
    upload:async(path:string,file:File,options?:{upsert?:boolean})=>{
      try{
        this.ensureConfigured();
        const {data:{session}}=await this.getSession();
        const response=await fetch(`${this.url}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`,{
          method:'POST',
          headers:{
            apikey:this.key,
            Authorization:`Bearer ${session?.access_token||this.key}`,
            'Content-Type':file.type||'application/octet-stream',
            'x-upsert':options?.upsert?'true':'false'
          },
          body:file
        });
        const body=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(body.message||body.error||'File upload failed');
        return {data:body,error:null};
      }catch(error){return {data:null,error:{message:error instanceof Error?error.message:'File upload failed'}};}
    },
    remove:async(paths:string[])=>{
      try{
        this.ensureConfigured();
        const {data:{session}}=await this.getSession();
        const response=await fetch(`${this.url}/storage/v1/object/${bucket}`,{
          method:'DELETE',
          headers:{apikey:this.key,Authorization:`Bearer ${session?.access_token||this.key}`,'Content-Type':'application/json'},
          body:JSON.stringify({prefixes:paths})
        });
        const body=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(body.message||'File delete failed');
        return {data:body,error:null};
      }catch(error){return {data:null,error:{message:error instanceof Error?error.message:'File delete failed'}};}
    },
    getPublicUrl:(path:string)=>({data:{publicUrl:`${this.url}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`}})
  })};
}
let client: BrowserSupabaseClient|null=null;
export function getSupabaseBrowserClient(){if(!client)client=new BrowserSupabaseClient();return client;}
