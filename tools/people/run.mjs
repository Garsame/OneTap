import { person } from './bake.mjs';
const O=new URL('../../src/assets/people/', import.meta.url).pathname;
const face=['eyes-high-poly','teeth-teeth_base','tongue-tongue01'];
const man=(x={})=>({'macro/sexM':1,'macro/africanM':.62,'macro/caucasianM':.38,'macro/heightUpM':.06,'macro/muscleUpM':.08,'macro/weightDownM':.35,'nose/nose-scale-horiz-decr':.35,'mouth/mouth-lowerlip-volume-decr':.2,...x});
const woman=(x={})=>({'macro/sexF':1,'macro/africanF':.55,'macro/caucasianF':.45,'macro/weightDownF':.15,'macro/ageYoungF':.35,'nose/nose-scale-horiz-decr':.5,'chin/chin-width-decr':.35,'head/head-oval':.4,'eyes/l-eye-scale-incr':.25,'eyes/r-eye-scale-incr':.25,'eyebrows/eyebrows-trans-up':.3,...x});
const m=(h,b,c,s)=>[...face,'eyebrows-'+b,'eyelashes-eyelashes01','hair-'+h,...c.map(x=>'clothes-'+x),'clothes-'+s];
const f=(h,c)=>[...face,'eyebrows-eyebrow009','eyelashes-eyelashes02','clothes-'+h,'clothes-'+c,'clothes-shoes02'];
const all={
 axmed:{shape:man(),skin:'young_african_male',skinTint:'#fff4ea',items:m('culturalibre_hair_02','eyebrow006',['male_casualsuit01'],'shoes01')},
 hodan:{shape:woman(),skin:'young_african_female',skinTint:'#fff6ee',items:f('hijab01','abaya01'),tint:{hijab01:'#c98f86',abaya01:'#24406b'}},
 cabdi:{shape:man({'macro/weightDownM':0,'macro/weightUpM':.12,'macro/ageOldM':.22}),skin:'middleage_african_male',skinSize:1024,items:m('culturalibre_hair_02','eyebrow001',['male_elegantsuit01'],'shoes01')},
 sahra:{shape:woman({'macro/ageYoungF':.1,'macro/heightDownF':.05}),skin:'middleage_african_female',skinSize:1024,items:f('amira01','dress_maxi01'),tint:{amira01:'#ece6da',dress_maxi01:'#1f6f6b'}},
 yuusuf:{shape:man({'macro/heightDownM':.08,'head/head-round':.3}),skin:'young_african_male',skinSize:1024,items:m('short04','eyebrow003',['male_casualsuit05'],'shoes04')},
};
const want=process.argv.slice(2);
for (const [k,c] of Object.entries(all)) if(!want.length||want.includes(k)) await person({name:k,...c},`${O}${k}.glb`);
