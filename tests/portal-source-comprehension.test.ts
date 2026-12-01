import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('../apps/portal/node_modules/server-only/index.js',()=>({}));
const identity=vi.hoisted(()=>vi.fn());
const store=vi.hoisted(()=>({consume:vi.fn(),acknowledgeSource:vi.fn()}));
vi.mock('../apps/portal/src/server/auth',()=>({getIdentity:identity}));
vi.mock('../apps/portal/src/server/profiles',()=>({profiles:()=>store}));
import {POST} from '../apps/portal/app/api/source-comprehension/route';
beforeEach(()=>{vi.resetAllMocks();process.env.APP_ORIGIN='https://portal.example';identity.mockResolvedValue({id:'current',emailVerified:true});store.acknowledgeSource.mockResolvedValue({saved:true});});
const request=(origin='https://portal.example')=>new Request('https://portal.example/api/source-comprehension',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({sourceLanguage:'da',understandsSource:true})});
it('requires same-origin verified identity and forwards only the authenticated account',async()=>{
  expect((await POST(request('https://other.example'))).status).toBe(403);
  expect(store.acknowledgeSource).not.toHaveBeenCalled();
  identity.mockResolvedValueOnce({id:'current',emailVerified:false});
  expect((await POST(request())).status).toBe(401);
  expect((await POST(request())).status).toBe(200);
  expect(store.acknowledgeSource).toHaveBeenCalledWith('current',{sourceLanguage:'da',understandsSource:true});
});
