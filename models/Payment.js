const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Payment = sequelize.define('Payment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  orderId: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  userId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'users', key: 'id' } },
  plan: { type: DataTypes.ENUM('starter', 'pro', 'enterprise'), allowNull: false },
  amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  status: { type: DataTypes.ENUM('pending', 'success', 'failed', 'expired', 'cancelled'), defaultValue: 'pending' },
  paymentType: { type: DataTypes.STRING(50), allowNull: true },
  transactionId: { type: DataTypes.STRING(100), allowNull: true },
  transactionTime: { type: DataTypes.DATE, allowNull: true },
  settlementTime: { type: DataTypes.DATE, allowNull: true },
  fraudStatus: { type: DataTypes.STRING(20), allowNull: true },
  snapToken: { type: DataTypes.TEXT, allowNull: true },
  snapRedirectUrl: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'payments', timestamps: true, underscored: true });

module.exports = Payment;
