import './styles/tokens.css';
import './styles/app.css';
import { mount } from './ui/App';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app not found');

mount(app);