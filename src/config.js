export const config = {
  port: process.env.PORT || 5000,
  jwtSecret: process.env.JWT_SECRET || 'invoice-app-secret',
  // Hardcoded credentials (see README) - for intern assignment only
  hardcodedUser: {
    email: 'admin@example.com',
    password: 'admin123',
  },
};
