import express from 'express';
import serverless from 'serverless-http';
import { createApiApp } from '../../server/createApp';

const wrapper = express();
wrapper.disable('x-powered-by');
wrapper.use((req, _res, next) => {
  let url = req.url || '/';
  if (url.startsWith('/.netlify/functions/api')) {
    url = url.slice('/.netlify/functions/api'.length) || '/';
  }
  if (url.startsWith('/api/api/')) {
    url = url.slice('/api'.length);
  }
  if (!url.startsWith('/api')) {
    url = `/api${url.startsWith('/') ? '' : '/'}${url}`;
  }
  req.url = url;
  next();
});
wrapper.use(createApiApp());

export const handler = serverless(wrapper);
