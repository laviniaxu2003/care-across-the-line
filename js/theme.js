/* Light/dark switch. Loaded in <head> so a saved choice applies before first paint.
   With no saved choice the site follows the system setting (the CSS media query);
   a click sets data-theme on <html>, which the CSS already honours, and remembers it.
   Charts read colour from CSS variables, so nothing needs redrawing. */
(function(){
"use strict";
var KEY="catl-theme", root=document.documentElement;
var sys=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null;
function saved(){ try{ var v=localStorage.getItem(KEY); return v==="dark"||v==="light"?v:null; }catch(e){ return null; } }
function save(v){ try{ localStorage.setItem(KEY,v); }catch(e){} }
function isDark(){ var t=root.getAttribute("data-theme"); return t?t==="dark":!!(sys&&sys.matches); }

var s=saved(); if(s) root.setAttribute("data-theme",s);

/* The button names the mode you can switch TO: "Dark mode" (moon) while the page is light,
   "Light mode" (sun) while it is dark. Label, icon and accessible name are set together here, so
   they cannot drift apart; the saved choice is read once above and written on click. */
var MOON='<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" fill="currentColor"/>';
var SUN='<circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" fill="none"/>';
function sync(){
  var on=isDark();
  [].forEach.call(document.querySelectorAll(".theme-toggle"),function(b){
    var svg=b.querySelector("svg"), lab=b.querySelector(".tt-label");
    if(svg) svg.innerHTML=on?SUN:MOON;
    if(lab) lab.textContent=on?"Light mode":"Dark mode";
    b.setAttribute("aria-label",on?"Switch to light mode":"Switch to dark mode");
    b.removeAttribute("aria-pressed");
    b.setAttribute("data-mode",on?"dark":"light");
  });
}
document.addEventListener("DOMContentLoaded",function(){
  [].forEach.call(document.querySelectorAll(".theme-toggle"),function(b){
    b.addEventListener("click",function(){
      var next=isDark()?"light":"dark";
      root.setAttribute("data-theme",next); save(next); sync();
    });
  });
  sync();
});
if(sys){ var f=function(){ if(!saved()) sync(); };
  if(sys.addEventListener) sys.addEventListener("change",f); else if(sys.addListener) sys.addListener(f); }
})();
