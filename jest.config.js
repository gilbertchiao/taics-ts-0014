// Jest 設定：專案為原生 ESM，測試只涵蓋 src/lib 的純函式與資料檢查
export default {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  transform: {},
};
