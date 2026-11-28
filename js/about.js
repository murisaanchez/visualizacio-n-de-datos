const timeline = document.getElementById('tl');
const colors = ['--ye', '--ro', '--ro', '--e3', '--e1', '--az', '--e4', '--ye', '--ro', '--e3'];

timeline.innerHTML = DATA.E3.map(
  (salida, k) => `
    <div style="--c:var(${colors[k]})">
      <b>S${k + 1}</b>
      <i>${salida.dt}</i>
      <i>${salida.ht}</i>
    </div>`,
).join('');
