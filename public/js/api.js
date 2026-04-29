const API = {
  async request(endpoint, options = {}) {
    const config = {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options
    };
    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
      config.body = JSON.stringify(config.body);
    }
    const response = await fetch(endpoint, config);
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Error occurred' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }
    return response.json();
  },

  register(username, email, password) {
    return this.request('/api/auth/register', { method: 'POST', body: { username, email, password } });
  },
  login(username, password) {
    return this.request('/api/auth/login', { method: 'POST', body: { username, password } });
  },
  logout() {
    return this.request('/api/auth/logout', { method: 'POST' });
  },
  getCurrentUser() {
    return this.request('/api/auth/me');
  },

  getUser(username) {
    return this.request(`/api/users/${username}`);
  },
  updateProfile(data) {
    return this.request('/api/users/profile', { method: 'PATCH', body: data });
  },
  searchUsers(query) {
    return this.request(`/api/users/search?q=${encodeURIComponent(query)}`);
  },

  createPost(content) {
    return this.request('/api/posts', { method: 'POST', body: { content } });
  },
  getFeed() {
    return this.request('/api/posts/feed');
  },
  getExplore() {
    return this.request('/api/posts/explore');
  },
  getUserPosts(userId) {
    return this.request(`/api/users/${userId}/posts`);
  },
  deletePost(postId) {
    return this.request(`/api/posts/${postId}`, { method: 'DELETE' });
  },

  getComments(postId) {
    return this.request(`/api/posts/${postId}/comments`);
  },
  addComment(postId, content) {
    return this.request(`/api/posts/${postId}/comments`, { method: 'POST', body: { content } });
  },
  deleteComment(commentId) {
    return this.request(`/api/comments/${commentId}`, { method: 'DELETE' });
  },

  toggleLike(postId) {
    return this.request(`/api/posts/${postId}/like`, { method: 'POST' });
  },

  toggleFollow(userId) {
    return this.request(`/api/users/${userId}/follow`, { method: 'POST' });
  }
};
