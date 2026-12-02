const chips=[...document.querySelectorAll(".chip")];
const cards=[...document.querySelectorAll(".course-card")];
const search=document.getElementById("search");
const level=document.getElementById("level");
const count=document.querySelector(".count");
const empty=document.getElementById("emptyState");
let category="Todas";

function applyFilters(){
  const q=search.value.trim().toLowerCase();
  let visible=0;

  cards.forEach(card=>{
    const matchCat=category==="Todas" || card.dataset.cat===category;
    const matchLevel=level.value==="Nivel" || card.dataset.level===level.value;
    const matchText=!q || card.textContent.toLowerCase().includes(q);
    const show=matchCat && matchLevel && matchText;
    card.hidden=!show;
    if(show) visible++;
  });

  count.textContent=visible+" "+(visible===1?"capacitación":"capacitaciones");
  empty.hidden=visible!==0;
}

chips.forEach(chip=>chip.addEventListener("click",()=>{
  chips.forEach(c=>c.classList.remove("active"));
  chip.classList.add("active");
  category=chip.dataset.cat;
  applyFilters();
}));

search.addEventListener("input",applyFilters);
level.addEventListener("change",applyFilters);