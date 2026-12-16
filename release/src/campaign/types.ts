export interface Contract {
  goal: string;
  id: number;
  seed: number;
  name: string;
  client: string;
  minutes: number;
  result: string;
  budget: number;
  mount: number;
  tolerance: number;
  target: number;
  waves: number;
  holes: number;
  cycles: number;
  rocks: number[];
  sources: number[];
  inputs: number;
  salt: number;
  regions: number;
}
