const Auth = {
  currentUser: null,

  async init() {
    try {
      const user = await API.getCurrentUser();
      this.currentUser = user;
      this.showApp();
      return true;
    } catch {
      this.showAuth();
      return false;
    }
  },

  showAuth() {
    document.getElementById('authModal').classList.add('active');
    document.getElementById('app').classList.add('hidden');
  },

  showApp() {
    document.getElementById('authModal').classList.remove('active');
    document.getElementById('app').classList.remove('hidden');
    this.updateUserUI();
    Feed.loadFeed();
  },

  updateUserUI() {
    if (!this.currentUser) return;
    const { username, avatar_url, followers, following } = this.currentUser;

    document.getElementById('createPostAvatar').src = avatar_url;
    document.getElementById('userAvatar').src = avatar_url;
    document.getElementById('userName').textContent = username;
    document.getElementById('userHandle').textContent = `@${username}`;
    document.getElementById('userFollowing').textContent = following || 0;
    document.getElementById('userFollowers').textContent = followers || 0;
    this.updateUserPosts();
  },

  async updateUserPosts() {
    try {
      const posts = await API.getUserPosts(this.currentUser.id);
      document.getElementById('userPosts').textContent = posts.length;
    } catch {
      document.getElementById('userPosts').textContent = '0';
    }
  },

  async login(username, password) {
    const result = await API.login(username, password);
    this.currentUser = result.user;
    this.showApp();
    Toast.success('Welcome back!');
  },

  async register(username, email, password) {
    const result = await API.register(username, email, password);
    this.currentUser = result.user;
    this.showApp();
    Toast.success('Account created!');
  },

  async logout() {
    await API.logout();
    this.currentUser = null;
    this.showAuth();
    Toast.success('Logged out');
  },

  isLoggedIn() {
    return !!this.currentUser;
  }
};

document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    document.getElementById(`${target}Form`).classList.add('active');
    document.getElementById('loginError').textContent = '';
    document.getElementById('registerError').textContent = '';
  });
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value;
  const password = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  errorEl.textContent = '';
  try {
    await Auth.login(username, password);
  } catch (error) {
    errorEl.textContent = error.message || 'Invalid credentials';
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('regUsername').value;
  const email = document.getElementById('regEmail').value;
  const password = document.getElementById('regPassword').value;
  const errorEl = document.getElementById('registerError');
  errorEl.textContent = '';
  if (password.length < 6) {
    errorEl.textContent = 'Password must be at least 6 characters';
    return;
  }
  try {
    await Auth.register(username, email, password);
  } catch (error) {
    errorEl.textContent = error.message || 'Registration failed';
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => Auth.logout());

document.getElementById('statPosts').addEventListener('click', () => {
  if (Auth.currentUser) Feed.navigateTo('feed');
});

document.getElementById('statFollowing').addEventListener('click', () => {
  if (Auth.currentUser) Profile.showFollowList(Auth.currentUser.username, 'following');
});

document.getElementById('statFollowers').addEventListener('click', () => {
  if (Auth.currentUser) Profile.showFollowList(Auth.currentUser.username, 'followers');
});
