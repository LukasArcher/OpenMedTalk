import { expect,it,vi } from 'vitest';
vi.mock('../packages/translations/data/patient.v0.2.draft.json',()=>({default:{
  sourceHash:'a'.repeat(64),contentHash:'b'.repeat(64),version:'synthetic',
  items:{one:{version:1,text:{ar:'AI question one'}},two:{version:1,text:{ar:'AI question two'}}},
  responseTypes:{bool:{kind:'single_choice',options:[{id:'yes',label:{en:'Synthetic source',da:'Syntetisk kilde',ar:'AI answer'}}]}},
  commonNonanswers:[{id:'unknown',label:{en:'Synthetic unknown',da:'Syntetisk ukendt',ar:'AI unknown'}}],
}}));
vi.mock('../packages/translations/data/editorial-overrides.v1.json',()=>({default:{
  format:'openmedtalk.editorial-overrides.v1',sourceCatalogHash:'a'.repeat(64),items:{
    answers_bool:{ar:{sourceVersion:1,payload:{text:'bool',response:{options:[{id:'yes',label:'Reviewed shared answer'}]},nonanswers:[]}}},
    answers_nonanswers:{ar:{sourceVersion:1,payload:{text:'nonanswers',response:{},nonanswers:[{id:'unknown',label:'Reviewed shared unknown'}]}}},
  },
}}));
import {patientText,patientResponse} from '../packages/translations/patient';
it('uses separately approved shared labels for every applicable question while preserving source and question text',()=>{
  for(const id of ['one','two']) {
    const result=patientResponse(id,1,'bool','ar');
    expect(result.spec.options?.[0]?.label.ar).toBe('Reviewed shared answer');
    expect(result.spec.options?.[0]?.label.en).toBe('Synthetic source');
    expect(result.nonanswers[0]?.label.ar).toBe('Reviewed shared unknown');
    expect(patientText(id,1,'ar')).toBe(`AI question ${id}`);
  }
});
