import 'server-only';
import {cache} from 'react';
import {getExtras} from './extras';
import {getAgenda, getMail} from './google';
import {getHealth} from './health';
import {getMarket} from './market';
import {getNews} from './news';
import {getTasks} from './tasks';

// One request renders the shell and a page; both may ask for the same
// source. cache() makes the second ask free.
export const loadMarket = cache(getMarket);
export const loadNews = cache(getNews);
export const loadAgenda = cache(getAgenda);
export const loadMail = cache(getMail);
export const loadExtras = cache(getExtras);
export const loadTasks = cache(getTasks);

/** Profile plus the meals of the given days; keyed so pages can share it. */
export const loadHealth = cache((daysKey: string) => getHealth(daysKey.split(',')));
