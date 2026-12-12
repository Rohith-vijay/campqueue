const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

async function register(req, res) {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) throw ApiError.conflict('An account with this email exists');

  // Bootstrap rule: the very first account becomes the admin, everyone after
  // that is a volunteer. Admins can promote others later (see README limitations).
  const isFirstUser = (await User.estimatedDocumentCount()) === 0;
  const user = await User.create({
    name,
    email,
    passwordHash: await User.hashPassword(password),
    role: isFirstUser ? ROLES.ADMIN : ROLES.VOLUNTEER,
  });

  res.status(201).json({ success: true, data: { user, token: signToken(user) } });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  // Same message for "no such user" and "wrong password" so we don't reveal which emails exist.
  if (!user || !(await user.verifyPassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  res.json({ success: true, data: { user, token: signToken(user) } });
}

function me(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, me };
