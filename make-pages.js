const fs = require('fs');

const pages = [
  { id: 'earth', title: 'EARTH-616' },
  { id: 'asteroids', title: 'ASTEROIDS' },
  { id: 'missions', title: 'MISSIONS' },
  { id: 'beyond', title: 'THE BEYOND' }
];

pages.forEach(p => {
  fs.mkdirSync(p.id, { recursive: true });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${p.title} | SPACIAL</title>
    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@800;900&family=VT323&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="./style.css">
</head>
<body>
    <div class="container">
        <a href="../index.html" class="back-btn">&lt; RETURN TO VOID</a>
        <h1 class="logo glitch" data-text="${p.title}">${p.title}</h1>
        <p>Establishing secure link... awaiting cosmic telemetry.</p>
    </div>
    <script type="module" src="./script.js"></script>
</body>
</html>`;

  const css = `body, html {
    margin: 0;
    padding: 0;
    background: #030303;
    color: #fff;
    font-family: 'VT323', monospace;
    height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
}

.container {
    text-align: center;
}

.logo {
    font-family: 'Montserrat', sans-serif;
    font-weight: 900;
    font-size: 6rem;
    letter-spacing: 0.8rem;
    color: #00f0ff;
    text-shadow: -3px 0 #0ff, 3px 0 #f0f;
    margin: 1rem 0;
    animation: glitch 3s infinite;
}

.back-btn {
    position: absolute;
    top: 3rem;
    left: 3rem;
    color: #e0f7fa;
    text-decoration: none;
    font-size: 1.5rem;
    border: 2px solid rgba(0,240,255,0.3);
    padding: 0.8rem 1.5rem;
    border-radius: 8px;
    transition: 0.3s;
}

.back-btn:hover {
    background: rgba(0,240,255,0.1);
    border-color: #00f0ff;
    box-shadow: 0 0 15px #00f0ff;
    transform: translateX(-5px);
}

p {
    font-size: 2rem;
    color: rgba(255,255,255,0.6);
}

@keyframes glitch {
    0%, 100% { transform: none; text-shadow: -3px 0 #0ff, 3px 0 #f0f; }
    95% { transform: translate(-2px, 0); text-shadow: 4px 0 #0ff, -4px 0 #f0f; }
    97% { transform: translate(2px, 0); text-shadow: -4px 0 #0ff, 4px 0 #f0f; }
}`;

  const js = `console.log('${p.title} module initialized.');`;

  fs.writeFileSync(p.id + '/index.html', html);
  fs.writeFileSync(p.id + '/style.css', css);
  fs.writeFileSync(p.id + '/script.js', js);
});
