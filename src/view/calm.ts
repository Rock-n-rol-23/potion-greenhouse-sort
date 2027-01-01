const query=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):undefined

export const calm=()=>!!query?.matches
