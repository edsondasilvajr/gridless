'use strict'
;(()=>{
 const id='G-PN1VKC16W3',key='gridless-analytics-v1'
 if(!/^G-[A-Z0-9]+$/.test(id)||!['gridless3d.com','www.gridless3d.com'].includes(location.hostname))return
 const banner=$('metrics')
 let choice,loaded=false
 try{choice=localStorage.getItem(key)}catch{}
 $('privacy').hidden=false
 $('privacy').onclick=()=>{banner.hidden=false}
 function start(){
  if(loaded)return
  loaded=true
  window['ga-disable-'+id]=false
  window.dataLayer=window.dataLayer||[]
  function gtag(){window.dataLayer.push(arguments)}
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'})
  gtag('js',new Date())
  let ref=''
  try{ref=new URL(document.referrer).origin}catch{}
  gtag('config',id,{allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:ref})
  window.gridEvent=(name,args={})=>{if(choice==='yes')gtag('event',name,args)}
  const tag=document.createElement('script')
  tag.async=true;tag.src='https://www.googletagmanager.com/gtag/js?id='+id
  document.head.append(tag)
 }
 function decide(value){
  banner.hidden=true;choice=value
  try{localStorage.setItem(key,value)}catch{}
  if(value==='yes')start()
  else{
   window['ga-disable-'+id]=true
   for(const c of document.cookie.split(';')){
    const name=c.trim().split('=')[0]
    if(/^_ga(_[a-zA-Z0-9]+)?$/.test(name))for(const d of ['','; Domain=gridless3d.com'])document.cookie=name+'=; Max-Age=0; Path=/'+d
   }
   if(loaded)location.reload()
  }
 }
 $('yesMetrics').onclick=()=>decide('yes')
 $('noMetrics').onclick=()=>decide('no')
 if(choice==='yes')start()
 else if(!choice)banner.hidden=false
})()
