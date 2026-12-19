// Configuração própria, seguindo a estrutura documentada do RemNote:
// cada arquivo em src/widgets vira um entry (index.tsx é o entrypoint do
// plugin; os demais são widgets registrados pelo index), public/ é copiado
// para a raiz do build (manifest.json fica na raiz do zip).
const fs = require('fs');
const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

const widgetsDir = path.resolve(__dirname, 'src/widgets');
const entries = {};
for (const file of fs.readdirSync(widgetsDir)) {
  if (/\.(tsx|ts)$/.test(file)) {
    entries[file.replace(/\.(tsx|ts)$/, '')] = path.join(widgetsDir, file);
  }
}

const isProd = process.env.NODE_ENV === 'production';

module.exports = {
  mode: isProd ? 'production' : 'development',
  entry: entries,
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    clean: true,
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
  },
  module: {
    rules: [
      {
        test: /\.(ts|tsx)$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'esbuild-loader',
            options: { loader: 'tsx', target: 'es2020' },
          },
        ],
      },
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
    ],
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        { from: 'public', to: '.' },
        { from: 'README.md', to: 'README.md' },
      ],
    }),
    new MiniCssExtractPlugin({ filename: '[name].css' }),
    ...Object.keys(entries).map(
      (name) =>
        new HtmlWebpackPlugin({
          filename: `${name}.html`,
          chunks: [name],
          inject: 'body',
          title: name,
        })
    ),
  ],
  devServer: {
    port: 8080,
    static: { directory: path.resolve(__dirname, 'public') },
    headers: { 'Access-Control-Allow-Origin': '*' },
  },
  devtool: isProd ? false : 'eval-source-map',
};
