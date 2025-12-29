const API_KEY = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI0MDUwODFiZmFmOWQ3NmY1ZDJiMzA4ZDM4OWEzZjMyYyIsIm5iZiI6MTc2NzAxNDkwNS40ODEsInN1YiI6IjY5NTI4MWY5MWYwNjcxMjkxZWMzN2JmNyIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.TPvr4U84l4-Y4YQUYmDf_x0pyXtNOJEyts3BRQWrezQ';

let page = 1;
let currentQuery = '';
let currentType  = 'movie';
let currentGenre = '';
let currentItem  = null; // для комментов/трейлера

const results = document.getElementById('results');
const modal   = document.getElementById('modal');

/* ---------- тема ---------- */
const themeBtn = document.getElementById('theme-toggle');
if (localStorage.theme === 'light') { document.body.classList.add('light'); themeBtn.textContent = '☀'; }
themeBtn.onclick = () => {
  document.body.classList.toggle('light');
  const light = document.body.classList.contains('light');
  localStorage.theme = light ? 'light' : 'dark';
  themeBtn.textContent = light ? '☀' : '🌓';
};

/* ---------- жанры ---------- */
async function loadGenres() {
  const [mov, tv] = await Promise.all([
    fetch(`https://api.themoviedb.org/3/genre/movie/list?language=ru`, { headers: { 'Authorization': `Bearer ${API_KEY}` } }).then(r => r.json()),
    fetch(`https://api.themoviedb.org/3/genre/tv/list?language=ru`,   { headers: { 'Authorization': `Bearer ${API_KEY}` } }).then(r => r.json())
  ]);
  const all = [...mov.genres, ...tv.genres];
  const map = new Map();
  all.forEach(g => map.set(g.id, g.name));
  const select = document.getElementById('genre');
  map.forEach((name, id) => {
    const opt = document.createElement('option');
    opt.value = id; opt.textContent = name;
    select.appendChild(opt);
  });
}

/* ---------- загрузка ---------- */
async function loadMovies(pg = 1) {
  const query = document.getElementById('search').value.trim();
  const type  = document.getElementById('type').value;
  const genre = document.getElementById('genre').value;

  currentQuery = query;
  currentType  = type;
  currentGenre = genre;

  const url = query
    ? `https://api.themoviedb.org/3/search/${type}?query=${encodeURIComponent(query)}&language=ru-RU&page=${pg}`
    : `https://api.themoviedb.org/3/discover/${type}?with_genres=${genre}&language=ru-RU&page=${pg}`;

  const res = await fetch(url, { headers: { 'Authorization': `Bearer ${API_KEY}` } });
  const data = await res.json();

  if (pg === 1) results.innerHTML = '';
  if (!data.results || data.results.length === 0) {
    if (pg === 1) results.innerHTML = '<p>Ничего не найдено</p>';
    return;
  }

  data.results.forEach(item => {
    const div = document.createElement('div');
    div.className = 'movie';
    const title = item.title || item.name;
    const poster = item.poster_path
      ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
      : 'https://via.placeholder.com/200x300?text=Нет+постера';
    div.innerHTML = `<img src="${poster}" alt="${title}" /><h3>${title}</h3>`;
    results.appendChild(div);
    div.onclick = () => showModal(item, type);
  });
  page = pg;
}

/* ---------- модалка + трейлер + комменты ---------- */
async function showModal(item, type) {
  currentItem = { id: item.id, type, title: item.title || item.name, poster: item.poster_path };

  document.getElementById('modal-title').textContent   = currentItem.title;
  document.getElementById('modal-poster').src          = item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '';
  document.getElementById('modal-overview').textContent= item.overview || 'Описание отсутствует.';
  document.getElementById('modal-date').textContent    = item.release_date || item.first_air_date || '—';
  document.getElementById('modal-rating').textContent  = item.vote_average || '—';

  const favBtn = document.getElementById('fav-btn');
  const favs   = JSON.parse(localStorage.getItem('fav') || '[]');
  const isFav  = favs.some(f => f.id === item.id && f.type === type);
  favBtn.textContent = isFav ? '❌ Убрать' : '⭐ В избранное';
  favBtn.classList.toggle('faved', isFav);
  favBtn.onclick = () => toggleFav(item, type);

  /* трейлер */
  const trailerDiv = document.getElementById('modal-trailer');
  trailerDiv.innerHTML = 'Загрузка трейлера...';
  const videosRes = await fetch(`https://api.themoviedb.org/3/${type}/${item.id}/videos?language=ru-RU`, {
    headers: { 'Authorization': `Bearer ${API_KEY}` }
  });
  const videosData = await videosRes.json();
  const trailer = videosData.results.find(v => v.type === 'Trailer' && v.site === 'YouTube');
  trailerDiv.innerHTML = trailer
    ? `<iframe width="100%" height="315" src="https://www.youtube.com/embed/${trailer.key}" frameborder="0" allowfullscreen></iframe>`
    : '<p>Трейлер не найден</p>';

  /* комментарии */
  loadComments();
  modal.style.display = 'block';
}

function toggleFav(item, type) {
  let favs = JSON.parse(localStorage.getItem('fav') || '[]');
  const idx = favs.findIndex(f => f.id === item.id && f.type === type);
  if (idx === -1) favs.push({ id: item.id, type, title: item.title || item.name, poster: item.poster_path });
  else favs.splice(idx, 1);
  localStorage.setItem('fav', JSON.stringify(favs));
  showModal(item, type);
}

/* ---------- комментарии ---------- */
function loadComments() {
  const list = document.getElementById('comments-list');
  const key  = `comments_${currentItem.type}_${currentItem.id}`;
  const comments = JSON.parse(localStorage.getItem(key) || '[]');
  list.innerHTML = comments.map(c => `<li>${c}</li>`).join('');
}
function saveComment() {
  const input = document.getElementById('comment-input');
  const text  = input.value.trim();
  if (!text) return;
  const key = `comments_${currentItem.type}_${currentItem.id}`;
  const comments = JSON.parse(localStorage.getItem(key) || '[]');
  comments.push(text);
  localStorage.setItem(key, JSON.stringify(comments));
  input.value = '';
  loadComments();
}

/* ---------- избранное ---------- */
document.getElementById('fav-page-btn').onclick = () => {
  const favs = JSON.parse(localStorage.getItem('fav') || '[]');
  results.innerHTML = '';
  if (favs.length === 0) {
    results.innerHTML = '<p>Избранное пусто</p>';
    return;
  }
  favs.forEach(item => {
    const div = document.createElement('div');
    div.className = 'movie';
    const poster = item.poster
      ? `https://image.tmdb.org/t/p/w500${item.poster}`
      : 'https://via.placeholder.com/200x300?text=Нет+постера';
    div.innerHTML = `<img src="${poster}" alt="${item.title}" /><h3>${item.title}</h3>`;
    results.appendChild(div);
    div.onclick = () => showModal({ id: item.id, title: item.title, overview: '', release_date: '', vote_average: '', poster_path: item.poster }, item.type);
  });
  document.getElementById('load-more').style.display = 'none';
};

/* ---------- пагинация ---------- */
document.getElementById('load-more').addEventListener('click', () => loadMovies(page + 1));

/* ---------- закрытие модалки ---------- */
document.addEventListener('click', e => {
  if (e.target.closest('.close')) modal.style.display = 'none';
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') modal.style.display = 'none';
});

/* ---------- старт ---------- */
window.onload = () => { loadGenres(); loadMovies(1); };