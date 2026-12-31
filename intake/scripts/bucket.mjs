// Test double for the local development server. No credentials or hosted data.
export class MemoryBucket{
  entries=new Map();
  async head(k){return this.entries.get(k)||null}
  async get(k){return this.head(k)}
  async put(key,body,{onlyIf,customMetadata}={}){
    const old=this.entries.get(key);
    if(onlyIf?.etagDoesNotMatch==='*'&&old || onlyIf?.etagMatches&&onlyIf.etagMatches!==old?.etag)return null;
    const obj={body,customMetadata,key,etag:crypto.randomUUID()};
    this.entries.set(key,obj);return obj;
  }
  async list({prefix,limit}){return {objects:[...this.entries.values()].filter(v=>v.key.startsWith(prefix)).sort((a,b)=>a.key.localeCompare(b.key)).slice(0,limit)}}
  async delete(keys){for(const k of keys)this.entries.delete(k)}
}
