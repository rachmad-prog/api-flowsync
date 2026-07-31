// const { Sequelize } = require('sequelize');
// require('dotenv').config();

// const sequelize = new Sequelize(
//   process.env.DB_NAME,
//   process.env.DB_USER,
//   process.env.DB_PASSWORD,
//   {
//     host: process.env.DB_HOST,
//     port: process.env.DB_PORT,
//     dialect: 'postgres',
//     logging: process.env.NODE_ENV === 'development' ? console.log : false,
//     pool: { max: 5, min: 0, acquire: 30000, idle: 10000 }
//   }
// );

// const connectDB = async () => {
//   try {
//     await sequelize.authenticate();
//     console.log(' PostgreSQL Connected');
//     await sequelize.sync({ alter: true });
//     console.log(' Models synchronized');
//   } catch (error) {
//     console.error(' DB Error:', error);
//     process.exit(1);
//   }
// };

// module.exports = { sequelize, connectDB };

const { Sequelize } = require("sequelize");
require("dotenv").config();

// PENTING: require eksplisit ini WAJIB ada.
// Sequelize me-load driver 'pg' secara dinamis berdasarkan opsi `dialect: "postgres"`,
// jadi bundler Vercel (@vercel/nft) tidak bisa mendeteksinya lewat static analysis
// dan akan MENGECUALIKAN 'pg' dari deployment -> runtime error
// "Please install pg package manually" walau pg ada di package.json & node_modules lokal.
require("pg");

// Sequelize langsung membaca string DATABASE_URL dari .env
const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: "postgres",
  logging: process.env.NODE_ENV === "development" ? console.log : false,
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false, // Penting untuk penyedia cloud seperti Neon agar tidak error SSL
    },
  },
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
});

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log("✅ PostgreSQL Connected");
    await sequelize.sync({ alter: true });
    console.log("✅ Models synchronized");
  } catch (error) {
    console.error("❌ DB Error:", error);
    // NOTE: jangan process.exit() di sini. Di Vercel, ini adalah lambda
    // yang bisa hidup lintas request (warm invocation) — process.exit()
    // akan mematikan seluruh function process, bukan cuma request ini.
    // Lempar errornya, biar pemanggil (server.js) yang memutuskan:
    // - lokal: startServer() menangkapnya lalu boleh exit
    // - Vercel: cukup dicatat di log, request berikutnya akan retry
    throw error;
  }
};

module.exports = { sequelize, connectDB };
