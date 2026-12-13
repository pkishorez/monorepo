import page from '../src/ui/index.tsx';
import './styles.css';

sessionStorage.setItem('connect:fake:local-ai-explainer', 'on');
page.mount(document.getElementById('root')!);
