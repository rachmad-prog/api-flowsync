const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const jwt = require('jsonwebtoken');

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || '/api/auth/google/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails[0].value;
        const name = profile.displayName;
        const avatar = profile.photos[0]?.value || null;
        const googleId = profile.id;

        // Cek apakah user sudah ada
        let user = await User.findOne({ where: { email } });

        if (!user) {
          // Buat user baru dengan password random (karena login via Google)
          const randomPassword = Math.random().toString(36).slice(-16) + Math.random().toString(36).slice(-16);
          const bcrypt = require('bcryptjs');
          const hashedPassword = await bcrypt.hash(randomPassword, 10);

          user = await User.create({
            name,
            email,
            password: hashedPassword,
            avatar,
            role: 'user',
            plan: 'starter',
          });
        }

        // Generate JWT token
        const token = jwt.sign(
          { id: user.id, email: user.email },
          process.env.JWT_SECRET,
          { expiresIn: '7d' }
        );

        return done(null, { user, token });
      } catch (error) {
        return done(error, null);
      }
    }
  )
);

passport.serializeUser((data, done) => {
  done(null, data.user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findByPk(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;
