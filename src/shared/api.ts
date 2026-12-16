/** Types shared by the server and the web app. */

type HealthResponse = {
  status: 'ok';
  name: 'hangar18';
  version: string;
};

export type { HealthResponse };
