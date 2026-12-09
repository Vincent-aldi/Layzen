import { writeFileSync } from 'fs';
import { generate } from './generator.mjs';

const page = {
  id: 'root',
  type: 'container',
  styles: { padding: '24px', fontFamily: 'sans-serif' },
  children: [
    { id: 'h', type: 'heading', props: { text: 'Halo Dunia' }, styles: { color: '#111827' } },
    {
      id: 'b',
      type: 'button',
      props: { text: 'Daftar' },
      styles: {
        backgroundColor: '#2563eb',
        color: '#ffffff',
        padding: '12px 24px',
        borderRadius: '8px',
        border: 'none',
      },
    },
  ],
};

const { html, css } = generate(page);

const full =
  '<!DOCTYPE html>\n<html lang="id">\n<head>\n<meta charset="UTF-8" />\n' +
  '<title>Hasil</title>\n<style>\n' + css + '\n</style>\n</head>\n<body>\n' +
  html + '\n</body>\n</html>';

writeFileSync('output.html', full);
console.log(html);
console.log(css);
console.log('\nFile output.html dibuat');



// import { useState } from 'react';
// import { useAuth } from './authStore';
// import LandingPage from './pages/LandingPage';
// import AuthPage from './AuthPage';
// import ProjectsPage from './ProjectsPage';
// import EditorPage from './EditorPage';

// export default function App() {
//   const token = useAuth((s) => s.token);
//   const [auth, setAuth] = useState<'login' | 'register' | null>(null);
//   const [projectId, setProjectId] = useState<number | null>(null);

//   if (!token) {
//     if (auth) {
//       return <AuthPage initialMode={auth} onBack={() => setAuth(null)} />;
//     }
//     return (
//       <LandingPage
//         onLogin={() => setAuth('login')}
//         onRegister={() => setAuth('register')}
//       />
//     );
//   }

//   if (projectId === null) return <ProjectsPage onOpen={setProjectId} />;

//   return (
//     <EditorPage
//       key={projectId}
//       projectId={projectId}
//       onBack={() => setProjectId(null)}
//     />
//   );
// }