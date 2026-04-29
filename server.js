const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: 'social-media-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

app.use(express.static(path.join(__dirname, 'public')));

const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
  }
});

const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files'));
  }
});

const requireAuth = (req, res, next) => {
  if (req.session.userId) next();
  else res.status(401).json({ error: 'Authentication required' });
};

const optionalAuth = (req, res, next) => {
  if (req.session.userId) req.userId = req.session.userId;
  next();
};

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password min 6 chars' });
  const result = await db.createUser(username, email, password);
  if (result.success) {
    req.session.userId = result.userId;
    const user = await db.getUserById(result.userId);
    res.json({ success: true, user });
  } else res.status(400).json({ error: result.error });
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  const user = await db.validateUser(username, password);
  if (user) {
    req.session.userId = user.id;
    res.json({ success: true, user });
  } else res.status(401).json({ error: 'Invalid credentials' });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await db.getUserById(req.session.userId);
  if (user) {
    const stats = await db.getFollowStats(user.id);
    res.json({ ...user, ...stats });
  } else res.status(404).json({ error: 'User not found' });
});

// User routes
app.get('/api/users/:username', optionalAuth, async (req, res) => {
  const user = await db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const stats = await db.getFollowStats(user.id);
  const profile = { id: user.id, username: user.username, bio: user.bio, avatar_url: user.avatar_url, created_at: user.created_at, ...stats };
  if (req.userId) {
    profile.isFollowing = await db.isFollowing(req.userId, user.id);
    profile.isSelf = req.userId === user.id;
  }
  res.json(profile);
});

app.patch('/api/users/profile', requireAuth, upload.single('avatar'), async (req, res) => {
  const updates = {};
  if (req.body.bio !== undefined) updates.bio = req.body.bio;
  if (req.file) updates.avatar_url = '/uploads/' + req.file.filename;
  const result = await db.updateUser(req.session.userId, updates);
  if (result.success) {
    const user = await db.getUserById(req.session.userId);
    const stats = await db.getFollowStats(user.id);
    res.json({ ...user, ...stats });
  } else res.status(400).json({ error: result.error });
});

app.get('/api/users/search', async (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json([]);
  const users = await db.searchUsers(q);
  res.json(users);
});

// Post routes
app.post('/api/posts', requireAuth, async (req, res) => {
  const { content } = req.body;
  if (!content || content.trim().length === 0) return res.status(400).json({ error: 'Content required' });
  if (content.length > 1000) return res.status(400).json({ error: 'Max 1000 chars' });
  const postId = await db.createPost(req.session.userId, content.trim());
  const post = await db.getPostById(postId);
  res.json(post);
});

app.get('/api/posts/feed', requireAuth, async (req, res) => {
  const posts = await db.getFeedPosts(req.session.userId);
  res.json(posts);
});

app.get('/api/posts/explore', async (req, res) => {
  const posts = await db.getAllPosts();
  res.json(posts);
});

app.get('/api/users/:userId/posts', async (req, res) => {
  const posts = await db.getUserPosts(parseInt(req.params.userId));
  res.json(posts);
});

app.get('/api/posts/:id', optionalAuth, async (req, res) => {
  const post = await db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  res.json(post);
});

app.delete('/api/posts/:id', requireAuth, async (req, res) => {
  const deleted = await db.deletePost(req.params.id, req.session.userId);
  if (deleted) res.json({ success: true });
  else res.status(403).json({ error: 'Cannot delete' });
});

// Comment routes
app.get('/api/posts/:postId/comments', async (req, res) => {
  const comments = await db.getCommentsByPost(req.params.postId);
  res.json(comments);
});

app.post('/api/posts/:postId/comments', requireAuth, async (req, res) => {
  const { content } = req.body;
  if (!content || content.trim().length === 0) return res.status(400).json({ error: 'Content required' });
  if (content.length > 500) return res.status(400).json({ error: 'Max 500 chars' });
  await db.createComment(req.params.postId, req.session.userId, content.trim());
  const comments = await db.getCommentsByPost(req.params.postId);
  res.json(comments);
});

app.delete('/api/comments/:id', requireAuth, async (req, res) => {
  const deleted = await db.deleteComment(req.params.id, req.session.userId);
  if (deleted) res.json({ success: true });
  else res.status(403).json({ error: 'Cannot delete' });
});

// Like routes
app.post('/api/posts/:postId/like', requireAuth, async (req, res) => {
  const result = await db.toggleLike(req.params.postId, req.session.userId);
  const post = await db.getPostById(req.params.postId);
  res.json({ liked: result.liked, like_count: post.like_count });
});

// Follow routes
app.post('/api/users/:userId/follow', requireAuth, async (req, res) => {
  const result = await db.toggleFollow(req.session.userId, req.params.userId);
  if (result.error) return res.status(400).json({ error: result.error });
  const stats = await db.getFollowStats(req.params.userId);
  res.json({ following: result.following, ...stats });
});

// Health & SPA
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
app.use('/api/*', (req, res) => res.status(404).json({ error: 'Not found' }));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Error' });
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
