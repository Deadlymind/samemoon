// Check both arrows against their own cards after doubling every computed size.
export function enlargedArrows(){
  const elements=[...document.querySelectorAll('*')].map(el=>[el,parseFloat(getComputedStyle(el).fontSize)])
  elements.forEach(([el,size])=>el.style.fontSize=size*2+'px')
  return [...document.querySelectorAll('#times button>svg')].map(arrow=>{
    const button=arrow.parentElement.getBoundingClientRect()
    const box=arrow.getBoundingClientRect()
    return button.bottom-box.bottom
  })
}

// Keep even one-character translations large enough to press.
export function shortTargets(){
  const visible=[...document.querySelectorAll('#manage button, #privacy, #message button')].filter(b=>b.offsetWidth)
  return visible.flatMap(b=>{
    const {width,height}=b.getBoundingClientRect()
    return width<44 || height<44 ? [[b.id||b.textContent,width,height]] : []
  })
}

export async function cityContrast(){
  await document.fonts.ready
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
  const canvas=document.querySelector('#sky')
  const rect=canvas.getBoundingClientRect(), ctx=canvas.getContext('2d')
  function luminance(values){
    return [...values].slice(0,3).reduce((sum,v,i)=>{
      const c=v/255
      return sum+[0.2126,0.7152,0.0722][i]*(c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4)
    },0)
  }
  return [...document.querySelectorAll('.sides .condition, .sides .bearing')].filter(el=>el.offsetWidth).map(el=>{
    const b=el.getBoundingClientRect()
    const bg=ctx.getImageData((b.left+b.width/2-rect.left)*canvas.width/rect.width,(b.top+b.height/2-rect.top)*canvas.height/rect.height,1,1).data
    return (luminance(getComputedStyle(el).color.match(/[0-9.]+/g))+.05)/(luminance(bg)+.05)
  })
}
