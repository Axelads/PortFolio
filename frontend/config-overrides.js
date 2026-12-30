const { overrideDevServer } = require('customize-cra');

module.exports = {
  devServer: overrideDevServer((config) => {
    // react-scripts 5 écrit sa configuration pour webpack-dev-server 4 ; la version 5 (failles corrigées) a renommé
    // ces réglages : « https » devient « server », les deux crochets de middlewares deviennent « setupMiddlewares ».
    const { https, onBeforeSetupMiddleware: avant, onAfterSetupMiddleware: apres, ...reste } = config;
    return {
      ...reste,
      allowedHosts: 'all', // Permet tous les hôtes
      server: https ? { type: 'https', options: https === true ? {} : https } : 'http',
      setupMiddlewares: (middlewares, serveur) => {
        avant(serveur);
        apres({ app: { use: (middleware) => middlewares.push(middleware) } });
        return middlewares;
      },
    };
  }),
};
