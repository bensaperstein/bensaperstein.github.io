const menu = document.querySelector('#menu');
const header = menu.closest('header');
function toggle(open){
  menu.setAttribute('aria-expanded',String(open));
  header.classList.toggle('expanded',open);
}
menu.hidden=false;
header.classList.add('ready');
menu.onclick=()=>toggle(!header.classList.contains('expanded'));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && header.classList.contains('expanded')){
    toggle(false);
    menu.focus();
  }
});
for(const type of ['focusin','click']) document.addEventListener(type,e=>{
  if(!header.contains(e.target))toggle(false);
});
menu.addEventListener('click',()=>{
  if(header.classList.contains('expanded')) header.querySelector('nav a').focus();
});
