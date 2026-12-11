import './styles/tokens.css';
import './styles/app.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Не найден корневой элемент #app');
}

const heading = document.createElement('h1');
heading.textContent = 'ОПТИМА // ТЕТИС-7';
app.append(heading);
