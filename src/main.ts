import './styles/tokens.css';
import './styles/app.css';
import { mount } from './ui/App';

const root = document.getElementById('app');
if (!root) throw new Error('#app not found');

mount(root);