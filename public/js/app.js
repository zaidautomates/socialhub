document.addEventListener('DOMContentLoaded', () => {
  Feed.init();
  Auth.init().then(() => console.log(Auth.isLoggedIn() ? 'Logged in' : 'Need login'));
});
