const Profile = {
  currentProfile: null,

  async loadProfile(username) {
    document.querySelector('.create-post-card').style.display = 'none';
    document.querySelector('.search-container').style.display = 'none';
    const feedContainer = document.getElementById('feedContainer');
    feedContainer.innerHTML = '<div style="text-align:center;padding:40px;">Loading...</div>';

    try {
      const profile = await API.getUser(username);
      this.currentProfile = profile;
      this.renderProfile(profile, feedContainer);
      document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(l => {
        l.classList.toggle('active', l.dataset.page === 'profile');
      });
    } catch {
      feedContainer.innerHTML = `
        <div class="profile-not-found">
          <h2>User Not Found</h2>
          <p>User "${username}" doesn't exist.</p>
          <button class="btn btn-primary" onclick="Profile.goBack()">Go Back</button>
        </div>`;
    }
  },

  renderProfile(profile, container) {
    const isOwn = Auth.currentUser && profile.id === Auth.currentUser.id;
    const joined = new Date(profile.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });

    container.innerHTML = `
      <div class="profile-container">
        <div class="profile-header">
          <img src="${profile.avatar_url}" class="profile-avatar-large" id="profileAvatar">
          <h2>${profile.username}</h2>
          <p class="profile-handle">@${profile.username} · Joined ${joined}</p>
          <p class="profile-bio" id="profileBio">${profile.bio || 'No bio yet'}</p>
          <div class="profile-stats">
            <div class="profile-stat"><span class="profile-stat-value">${profile.followers}</span><span class="profile-stat-label">Followers</span></div>
            <div class="profile-stat"><span class="profile-stat-value">${profile.following}</span><span class="profile-stat-label">Following</span></div>
          </div>
          <div class="profile-actions">
            ${isOwn ? `<button class="btn btn-outline" onclick="Profile.editProfile()">Edit Profile</button>` : `<button class="btn ${profile.isFollowing ? 'btn-secondary' : 'btn-primary'}" onclick="Profile.toggleFollow(${profile.id})">${profile.isFollowing ? 'Following' : 'Follow'}</button>`}
            <button class="btn btn-secondary" onclick="Profile.goBack()">Back</button>
          </div>
        </div>
        <div id="profilePosts"></div>
      </div>`;
    this.loadUserPosts(profile.id);
  },

  async loadUserPosts(userId) {
    const container = document.getElementById('profilePosts');
    try {
      const posts = await API.getUserPosts(userId);
      if (posts.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>No posts</h3></div>';
        return;
      }
      container.innerHTML = '<h3 style="margin-bottom:16px">Posts</h3>' + posts.map(p => Feed.createPostHTML(p)).join('');
      Feed.attachPostHandlers(container);
    } catch {
      container.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:40px;">Failed to load</p>';
    }
  },

  goBack() {
    document.querySelector('.create-post-card').style.display = '';
    document.querySelector('.search-container').style.display = '';
    Feed.navigateTo('feed');
  },

  showFollowList(username, type) {
    const modal = document.createElement('div');
    modal.className = 'modal follow-modal active';
    modal.innerHTML = `
      <div class="modal-overlay" onclick="this.parentElement.remove()"></div>
      <div class="modal-content follow-list-modal">
        <div class="follow-list-header">
          <h3>${type === 'following' ? 'Following' : 'Followers'}</h3>
          <button class="close-modal-btn" onclick="this.closest('.modal').remove()">×</button>
        </div>
        <div class="follow-list-content" id="followListContent">
          <div style="text-align:center;padding:40px;color:var(--text-muted)">Loading...</div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    this.loadFollowList(username, type);
  },

  async loadFollowList(username, type) {
    const container = document.getElementById('followListContent');
    try {
      const user = await API.getUser(username);
      const mockList = type === 'following' ? [] : [];
      if (mockList.length === 0) {
        container.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted)">No ${type} yet</div>`;
        return;
      }
    } catch {
      container.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">Failed to load</div>';
    }
  },

  async toggleFollow(userId) {
    if (!Auth.isLoggedIn()) {
      Toast.error('Login to follow');
      return;
    }
    try {
      const result = await API.toggleFollow(userId);
      const btn = document.querySelector('.profile-actions .btn-primary, .profile-actions .btn-secondary');
      btn.className = `btn ${result.following ? 'btn-secondary' : 'btn-primary'}`;
      btn.textContent = result.following ? 'Following' : 'Follow';
      document.querySelector('.profile-stat-value').textContent = result.followers;
      Toast.success(result.following ? 'Following!' : 'Unfollowed');
    } catch (error) {
      Toast.error(error.message || 'Failed');
    }
  },

  editProfile() {
    const modal = document.createElement('div');
    modal.className = 'modal edit-profile-modal active';
    modal.innerHTML = `
      <div class="modal-overlay" onclick="this.parentElement.remove()"></div>
      <div class="modal-content">
        <form class="edit-profile-form" onsubmit="Profile.saveProfile(event)">
          <h3>Edit Profile</h3>
          <div class="avatar-upload">
            <img src="${Auth.currentUser.avatar_url}" class="avatar-preview" id="editAvatarPreview">
            <label class="avatar-upload-btn">Change Avatar<input type="file" id="editAvatarInput" accept="image/*" onchange="Profile.previewAvatar(event)" hidden></label>
          </div>
          <div class="form-group">
            <label>Bio</label>
            <textarea id="editBio" rows="3" maxlength="160">${Auth.currentUser.bio || ''}</textarea>
          </div>
          <div style="display:flex;gap:12px;">
            <button type="button" class="btn btn-secondary btn-full" onclick="this.closest('.modal').remove()">Cancel</button>
            <button type="submit" class="btn btn-primary btn-full">Save</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(modal);
  },

  previewAvatar(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => document.getElementById('editAvatarPreview').src = e.target.result;
    reader.readAsDataURL(file);
  },

  async saveProfile(e) {
    e.preventDefault();
    const formData = new FormData();
    formData.append('bio', document.getElementById('editBio').value.trim());
    const file = document.getElementById('editAvatarInput').files[0];
    if (file) formData.append('avatar', file);
    try {
      await fetch('/api/users/profile', { method: 'PATCH', body: formData });
      document.querySelector('.edit-profile-modal').remove();
      this.loadProfile(Auth.currentUser.username);
      Toast.success('Profile updated!');
    } catch {
      Toast.error('Failed to update');
    }
  }
};
