// Two games on one moon: the arcade mission (default) and the simulator with the cockpit (?klassisch).
if (new URLSearchParams(location.search).has('klassisch')) import('./classic.js'); else import('./play/start.js');
