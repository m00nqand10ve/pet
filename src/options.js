// Both live generation and the optional local cache use exactly the same inputs.
export function options({variant,age,hair}){
  const overrides={size:age==='juvenile'?.8:1};
  const breed=/^(siamese|british|silver)/.test(variant);
  if(!breed)overrides.longhair=hair==='long';
  if(variant==='ginger')Object.assign(overrides,{classic:false,eye:'aqua',coatWarmth:.17,coatLightness:.11,stripeC:1.24});
  if(variant==='calico')Object.assign(overrides,{white:.61});
  if(variant==='tuxedo')Object.assign(overrides,{white:.5,pinkNose:true,blaze:.68});
  return {variant,age,overrides,seed:17,quality:'medium'};
}

export function modelKey(opts){
  return `${opts.variant}-${opts.age}${opts.overrides.longhair?'-long':''}`;
}
