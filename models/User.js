const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(100), allowNull: false, unique: true, validate: { isEmail: true } },
  password: { type: DataTypes.STRING(255), allowNull: false },
  role: { type: DataTypes.ENUM('user', 'admin'), defaultValue: 'user' },
  plan: { type: DataTypes.ENUM('starter', 'pro', 'enterprise'), defaultValue: 'starter' },
  avatar: { type: DataTypes.STRING(255), defaultValue: null },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
}, { tableName: 'users', timestamps: true, underscored: true });

module.exports = User;