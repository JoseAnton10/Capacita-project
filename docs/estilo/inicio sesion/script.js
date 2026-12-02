const roles=[...document.querySelectorAll(".role")];
roles.forEach(button=>button.addEventListener("click",()=>{
  roles.forEach(item=>item.classList.remove("active"));
  button.classList.add("active");
}));
const pass=document.getElementById("password");
const toggle=document.getElementById("togglePassword");
toggle.addEventListener("click",()=>{
  const show=pass.type==="password";
  pass.type=show?"text":"password";
  toggle.setAttribute("aria-label",show?"Ocultar contraseña":"Mostrar contraseña");
});
document.getElementById("loginForm").addEventListener("submit",e=>e.preventDefault());