// Serves the game on this computer, to play it before it is published.
//   node tools/play.js
const path = require('path');
const { serve } = require('./browser');

serve(path.join(__dirname, '..', 'game'), 8000)
  .then(() => console.log('Play at http://localhost:8000 (Ctrl+C to stop)'))
  .catch((error) => {
    console.error(`✗ ${error.message}`);
    process.exit(1);
  });
