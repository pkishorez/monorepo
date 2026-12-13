import page from '../src/ui/index.tsx';
import './styles.css';

sessionStorage.setItem('connect:fake:library', 'on');
page.mount(document.getElementById('root')!);
