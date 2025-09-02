// webhook_server.js

import express from 'express';
import { exec } from 'child_process';
import morgan from 'morgan'
const app = express();
const PORT = 9000;

// Parse JSON and URL-encoded bodies (for GitHub webhook payloads)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined'))

// Map GitHub repo names to Docker Compose service names
const SERVICE_MAP = {
  Auth_Microservices: 'auth_microservices',
  data_query_microservices: 'data_query_microservices',
  ingestion_data_microservices: 'ingestion_data_microservices',
  upload_data_microservices: 'upload_data_microservices',
  ai_agent_microservices: 'ai_agent_microservices'
};

// Root directory containing repos and docker-compose.yml
const ROOT_DIR = 'D:\\backend_server';

app.post('/webhook', (req, res) => {
  console.log('🔍 GitHub Webhook Received');
  console.log('Headers:', req.headers);
  console.log('Body:', req.body);

  // Determine payload (handles both JSON and form-encoded)
  let payload;
  if (req.body.payload) {
    try {
      payload = JSON.parse(req.body.payload);
    } catch (e) {
      console.error('❌ Failed to parse payload field:', e);
      return res.status(400).send('Invalid payload format');
    }
  } else {
    payload = req.body;
  }

  const repo = payload.repository?.name;
  const ref = payload.ref || '';
  const branch = ref.split('/').pop();

  console.log(`🔔 Repo: ${repo}, Branch: ${branch}`);

  // Validate
  if (!repo || !SERVICE_MAP[repo]) {
    console.warn('❌ Unknown repository:', repo);
    return res.status(400).send(`Unknown repo: ${repo}`);
  }
  if (branch !== 'main') {
    console.log('⚠️ Ignoring branch:', branch);
    return res.status(200).send(`Ignored branch: ${branch}`);
  }

  const serviceName = SERVICE_MAP[repo];

  // Construct and execute command
  const cmd = [
    `cd /d ${ROOT_DIR}\\${repo}`,
    'git fetch --all',
    `git reset --hard origin/${branch}`,
    `cd /d ${ROOT_DIR}`,
    `docker-compose restart ${serviceName}`
  ].join(' && ');

  console.log('🚀 Executing:', cmd);
  exec(cmd, { shell: 'cmd.exe' }, (err, stdout, stderr) => {
    console.log('---- CMD STDOUT ----\n', stdout || '(no stdout)');
    console.log('---- CMD STDERR ----\n', stderr || '(no stderr)');

    if (err) {
      console.error('❌ Exec error:', err);
      return res.status(500).send('Failed to update service');
    }
    res.send(`✅ ${serviceName} updated & restarted`);
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Webhook server listening on http://localhost:${PORT}`);
});