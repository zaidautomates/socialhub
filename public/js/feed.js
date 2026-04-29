const Feed = {
  posts: [],

  init() {
    this.setupEventListeners();
    this.setupCreatePost();
    this.setupSearch();
  },

  setupEventListeners() {
    document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = link.dataset.page;
        if (page === 'create') {
          document.getElementById('postContent').focus();
        } else if (page === 'profile' && Auth.currentUser) {
          Profile.loadProfile(Auth.currentUser.username);
        } else {
          this.navigateTo(page);
        }
      });
    });
  },

  setupCreatePost() {
    const textarea = document.getElementById('postContent');
    const btn = document.getElementById('createPostBtn');
    const charCount = document.getElementById('charCount');

    textarea.addEventListener('input', () => {
      const len = textarea.value.length;
      charCount.textContent = len;
      btn.disabled = len === 0 || len > 1000;
      charCount.style.color = len > 1000 ? '#ef4444' : '';
    });

    btn.addEventListener('click', async () => {
      const content = textarea.value.trim();
      if (!content || content.length > 1000) return;
      btn.disabled = true;
      btn.textContent = 'Posting...';
      try {
        await API.createPost(content);
        textarea.value = '';
        charCount.textContent = '0';
        Toast.success('Post created!');
        this.loadFeed();
        Auth.updateUserPosts();
      } catch (error) {
        Toast.error('Failed to create post');
      } finally {
        btn.disabled = true;
        btn.textContent = 'Post';
      }
    });
  },

  setupSearch() {
    const searchInput = document.getElementById('searchInput');
    const searchResults = document.getElementById('searchResults');
    let timeout;

    searchInput.addEventListener('input', () => {
      clearTimeout(timeout);
      const query = searchInput.value.trim();
      if (query.length < 2) {
        searchResults.classList.remove('active');
        return;
      }
      timeout = setTimeout(async () => {
        try {
          const users = await API.searchUsers(query);
          this.renderSearchResults(users, searchResults);
        } catch {
          searchResults.classList.remove('active');
        }
      }, 300);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-container')) {
        searchResults.classList.remove('active');
      }
    });
  },

  renderSearchResults(users, container) {
    if (users.length === 0) {
      container.classList.remove('active');
      return;
    }
    container.innerHTML = users.map(u => `
      <div class="search-result-item" data-username="${u.username}">
        <img src="${u.avatar_url}" class="avatar">
        <div class="search-result-info">
          <h4>${u.username}</h4>
          <p>${u.bio || 'No bio'}</p>
        </div>
      </div>
    `).join('');
    container.classList.add('active');
    container.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('click', () => {
        Profile.loadProfile(item.dataset.username);
        container.classList.remove('active');
        document.getElementById('searchInput').value = '';
      });
    });
  },

  navigateTo(page) {
    this.currentPage = page;
    document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === page);
    });
    if (page === 'feed') this.loadFeed();
    else if (page === 'explore') this.loadExplore();
  },

  async loadFeed() {
    this.showLoading();
    try {
      this.posts = await API.getFeed();
      this.renderPosts(this.posts, 'Your feed is empty. Follow users!');
    } catch {
      Toast.error('Failed to load feed');
    } finally {
      this.hideLoading();
    }
  },

  async loadExplore() {
    this.showLoading();
    try {
      this.posts = await API.getExplore();
      this.renderPosts(this.posts, 'No posts yet. Be the first!');
    } catch {
      Toast.error('Failed to load explore');
    } finally {
      this.hideLoading();
    }
  },

  showLoading() {
    document.getElementById('feedContainer').innerHTML = '';
    document.getElementById('loadingSkeleton').classList.add('active');
    document.getElementById('emptyState').classList.add('hidden');
  },

  hideLoading() {
    document.getElementById('loadingSkeleton').classList.remove('active');
  },

  renderPosts(posts, emptyMsg) {
    const container = document.getElementById('feedContainer');
    const emptyState = document.getElementById('emptyState');
    if (posts.length === 0) {
      container.innerHTML = '';
      emptyState.querySelector('p').textContent = emptyMsg;
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');
    container.innerHTML = posts.map(p => this.createPostHTML(p)).join('');
    this.attachPostHandlers(container);
  },

  createPostHTML(post) {
    const timeAgo = this.formatTimeAgo(post.created_at);
    const isLiked = post.is_liked === 1;
    const isOwn = Auth.currentUser && post.user_id === Auth.currentUser.id;
    return `
      <article class="post-card" data-post-id="${post.id}">
        <div class="post-header">
          <div class="post-author">
            <img src="${post.avatar_url}" class="avatar">
            <div class="post-author-info">
              <h4 data-username="${post.username}">${post.username}</h4>
              <span class="time-ago">${timeAgo}</span>
            </div>
          </div>
          ${isOwn ? `
          <div class="post-menu">
            <button class="post-menu-btn">⋮</button>
            <div class="post-menu-dropdown">
              <button class="post-menu-item danger delete-post-btn">Delete</button>
            </div>
          </div>` : ''}
        </div>
        <div class="post-content">${this.escapeHtml(post.content)}</div>
        <div class="post-actions">
          <button class="post-action like-btn ${isLiked ? 'active' : ''}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
            </svg>
            <span class="like-count">${post.like_count}</span>
          </button>
          <button class="post-action comment-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span class="comment-count">${post.comment_count}</span>
          </button>
        </div>
        <div class="comments-section" style="display: none;">
          <div class="comments-list"></div>
          <div class="add-comment">
            <img src="${Auth.currentUser?.avatar_url || '/uploads/default-avatar.svg'}" class="avatar" style="width: 32px; height: 32px;">
            <input type="text" class="comment-input" placeholder="Write a comment...">
            <button class="add-comment-btn">Post</button>
          </div>
        </div>
      </article>
    `;
  },

  attachPostHandlers(container) {
    container.querySelectorAll('.post-author-info h4').forEach(el => {
      el.addEventListener('click', () => Profile.loadProfile(el.dataset.username));
    });

    container.querySelectorAll('.like-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('.post-card');
        const id = card.dataset.postId;
        btn.classList.add('liking');
        try {
          const r = await API.toggleLike(id);
          btn.classList.toggle('active', r.liked);
          btn.querySelector('svg').setAttribute('fill', r.liked ? 'currentColor' : 'none');
          btn.querySelector('.like-count').textContent = r.like_count;
        } catch {
          Toast.error('Failed to like');
        }
        setTimeout(() => btn.classList.remove('liking'), 300);
      });
    });

    container.querySelectorAll('.comment-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('.post-card');
        const section = card.querySelector('.comments-section');
        const visible = section.style.display !== 'none';
        if (visible) {
          section.style.display = 'none';
        } else {
          section.style.display = 'block';
          await this.loadComments(card.dataset.postId, section);
          section.querySelector('.comment-input').focus();
        }
      });
    });

    container.querySelectorAll('.add-comment-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('.post-card');
        const input = card.querySelector('.comment-input');
        const content = input.value.trim();
        if (!content) return;
        btn.disabled = true;
        try {
          await API.addComment(card.dataset.postId, content);
          input.value = '';
          await this.loadComments(card.dataset.postId, card.querySelector('.comments-section'));
          const count = card.querySelector('.comment-count');
          count.textContent = parseInt(count.textContent) + 1;
        } catch {
          Toast.error('Failed to add comment');
        }
        btn.disabled = false;
      });
    });

    container.querySelectorAll('.post-menu-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        btn.nextElementSibling.classList.toggle('active');
      });
    });

    document.addEventListener('click', () => {
      document.querySelectorAll('.post-menu-dropdown').forEach(d => d.classList.remove('active'));
    });

    container.querySelectorAll('.delete-post-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('.post-card');
        if (!confirm('Delete this post?')) return;
        try {
          await API.deletePost(card.dataset.postId);
          card.remove();
          Toast.success('Post deleted');
          Auth.updateUserPosts();
        } catch {
          Toast.error('Failed to delete');
        }
      });
    });
  },

  async loadComments(postId, container) {
    const list = container.querySelector('.comments-list');
    try {
      const comments = await API.getComments(postId);
      if (comments.length === 0) {
        list.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 20px;">No comments yet</p>';
        return;
      }
      list.innerHTML = comments.map(c => `
        <div class="comment" data-comment-id="${c.id}">
          <img src="${c.avatar_url}" class="avatar" style="width: 32px; height: 32px;">
          <div class="comment-content">
            <div class="comment-header">
              <span class="comment-author">${c.username}</span>
              <span class="comment-time">${this.formatTimeAgo(c.created_at)}</span>
            </div>
            <p class="comment-text">${this.escapeHtml(c.content)}</p>
            ${Auth.currentUser && c.user_id === Auth.currentUser.id ? `<button class="comment-delete-btn">Delete</button>` : ''}
          </div>
        </div>
      `).join('');

      list.querySelectorAll('.comment-delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const comment = btn.closest('.comment');
          if (!confirm('Delete comment?')) return;
          try {
            await API.deleteComment(comment.dataset.commentId);
            comment.remove();
            const card = container.closest('.post-card');
            const count = card.querySelector('.comment-count');
            count.textContent = Math.max(0, parseInt(count.textContent) - 1);
          } catch {
            Toast.error('Failed to delete');
          }
        });
      });
    } catch {
      list.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 20px;">Failed to load</p>';
    }
  },

  formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 4) return `${weeks}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
};

const Toast = {
  container: document.getElementById('toastContainer'),
  show(msg, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${msg}</span>`;
    this.container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },
  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'error'); }
};

Toast.info = function(msg) { this.show(msg, 'info'); };
