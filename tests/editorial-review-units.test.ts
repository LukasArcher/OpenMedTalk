import { expect, it } from 'vitest';
import { reviewUnitSources } from '../packages/editorial/review-units';
import { reviewFields, applyReviewEdits } from '../packages/editorial/review-content';
import { revisionHash } from '../packages/editorial/revision-hash';
import { applyBatch, emptyOverrides } from '../scripts/lib/editorial-manifest';
const source = {
  items: ['one','two'].map(id=>({id,sourceVersion:1,responseType:'bool',source:{da:{text:'Syntetisk tekst'},en:{text:'Synthetic text'}}})),
  responseTypes:{bool:{kind:'single_choice',recordsAnswer:true,options:[{id:'yes',label:{da:'Syntetisk ja',en:'Synthetic yes'}}]}},
  commonNonanswers:[{id:'unknown',label:{da:'Syntetisk ukendt',en:'Synthetic unknown'}}],
};
it('reviews repeated answer labels once independently of question text',()=>{
  const units=reviewUnitSources(source);
  expect(units.map(unit=>unit.item.id)).toEqual(['one','two','answers_bool','answers_nonanswers']);
  expect(reviewFields(units[0]!,null).map(field=>field.path)).toEqual(['/text']);
  expect(reviewFields(units[2]!,null).map(field=>field.path)).toEqual(['/response/options/0/label']);
  expect(reviewFields(units[3]!,null).map(field=>field.path)).toEqual(['/nonanswers/0/label']);
  expect(()=>applyReviewEdits(units[0]!,{'/text':'Translated','/response/options/0/label':'Hidden'})).toThrow();
});
it('binds answer source changes independently while retaining structural question policies',()=>{
  const changed=structuredClone(source);changed.responseTypes.bool.options[0]!.label.en='Changed synthetic label';
  const before=reviewUnitSources(source),after=reviewUnitSources(changed);
  expect(revisionHash(before[0])).toBe(revisionHash(after[0]));
  expect(revisionHash(before[2])).not.toBe(revisionHash(after[2]));
});
it('retains independently approved answer bundles through the public manifest validation',()=>{
  const unit=reviewUnitSources(source)[2]!;
  const payload=applyReviewEdits(unit,{'/response/options/0/label':'Synthetic target'});
  const batch={format:'openmedtalk.editorial-batch.v1',id:'11111111-1111-4111-8111-111111111111',entries:[{
    itemId:unit.item.id,locale:'ar',sourceHash:revisionHash(unit),revisionHash:'a'.repeat(64),sourceVersion:1,origin:'human',payload,
  }]};
  const result=applyBatch(source,emptyOverrides,batch,revisionHash(batch));
  expect(result.items.answers_bool?.ar?.payload).toEqual(payload);
  const changed=structuredClone(source);changed.responseTypes.bool.options[0]!.label.en='Changed synthetic label';
  expect(()=>applyBatch(changed,emptyOverrides,batch,revisionHash(batch))).toThrow();
});
