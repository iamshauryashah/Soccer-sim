import { pageAccess } from './page-access.js';
export default {
  async fetch(request,env){
    const denied=await pageAccess(request,env);
    if(denied)return denied;
    return env.ASSETS.fetch(request);
  }
};
