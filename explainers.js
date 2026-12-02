const projects = {
  solr: {
    title: 'From IMDb records to search results', hue: '#87dbff',
    nodes: [['IMDb data', 16, 28], ['HDFS', 49, 28], ['MapReduce', 82, 28], ['Next.js', 16, 72], ['Results', 49, 72], ['SolrCloud', 82, 72]],
    edges: [[0,1], [1,2], [2,5], [3,5], [5,4]],
    steps: [
      ['Store', 'Three HDFS nodes store and replicate the raw IMDb records.', [0,1], [0]],
      ['Index', 'MapReduce cleans the data and converts it to JSON. SolrCloud indexes the prepared records.', [1,2,5], [1,2]],
      ['Search', 'The Next.js app queries SolrCloud and displays the matching titles.', [3,5,4], [3,4]],
    ],
  },
  ktp: {
    title: 'How a lost UDP packet gets recovered', hue: '#ffc47c',
    nodes: [['Sender', 16, 50], ['UDP packet', 50, 24], ['Timeout', 50, 50], ['ACK', 50, 76], ['Receiver', 84, 50]],
    edges: [[0,1], [1,4], [0,2], [2,4], [4,3], [3,0]],
    steps: [
      ['Send', 'The sender puts sequence-numbered packets on UDP as its sliding window allows.', [0,1,4], [0,1]],
      ['Retry', 'If a packet goes unacknowledged, a timeout triggers a retransmission.', [0,2,4], [2,3]],
      ['Advance', 'The receiver acknowledges delivery. The sender advances its window and can send more data.', [4,3,0], [4,5]],
    ],
  },
  cpu: {
    title: 'One instruction through MiniRISCV', hue: '#acafff',
    nodes: [['Instruction RAM', 16, 30], ['Decoder', 50, 30], ['ALU', 84, 30], ['Registers', 50, 74], ['Data RAM', 84, 74]],
    edges: [[0,1], [1,3], [3,2], [2,3], [2,4]],
    steps: [
      ['Fetch', 'The program counter selects the next instruction from instruction block RAM.', [0,1], [0]],
      ['Decode', 'The control unit decodes the instruction and selects its register operands.', [1,3], [1]],
      ['Execute', 'The ALU computes the result or a memory address. The instruction determines whether registers or data RAM are updated.', [3,2,4], [2,3,4]],
    ],
  },
  rag: {
    title: 'How HMRAG answers a question', hue: '#f7a5ee',
    nodes: [['Image + text', 16, 50], ['Qdrant', 50, 24], ['Neo4j', 50, 76], ['LLM answer', 84, 50]],
    edges: [[0,1], [0,2], [1,3], [2,3]],
    steps: [
      ['Read', 'The pipeline uses the ScienceQA question text and an image description to form the query.', [0], []],
      ['Retrieve', 'Qdrant finds similar examples. Neo4j retrieves related entities and facts from the knowledge graph.', [0,1,2], [0,1]],
      ['Answer', 'The language model receives both kinds of context and generates an answer.', [1,2,3], [2,3]],
    ],
  },
  review: {
    title: 'Testing whether reviewers track behavior', hue: '#a8ef9f',
    nodes: [['Same commits', 16, 50], ['Condition A', 50, 24], ['Condition B', 50, 76], ['Blind grades', 84, 50]],
    edges: [[0,1], [0,2], [1,3], [2,3]],
    steps: [
      ['Pair', 'The benchmark holds the Git commits fixed and changes one deployment condition.', [0,1,2], [0,1]],
      ['Collect', 'It records what each reviewer says under both conditions.', [1,2], []],
      ['Compare', 'Blinded grading compares reviewer claims with observed behavior and ties scores back to the evidence.', [1,2,3], [2,3]],
    ],
  },
  quintet: {
    title: 'From dashboard to database and back', hue: '#f4e979',
    nodes: [['Dashboard', 16, 50], ['Role check', 50, 24], ['FastAPI', 50, 76], ['PostgreSQL', 84, 50]],
    edges: [[0,1], [1,2], [2,3], [3,2], [2,0]],
    steps: [
      ['Open', 'Students, instructors, administrators and analysts start from dashboards for their roles.', [0], []],
      ['Request', 'A dashboard action reaches FastAPI through a role-specific endpoint.', [0,1,2], [0,1]],
      ['Update', 'FastAPI reads or writes PostgreSQL and sends the result back to the dashboard.', [2,3,0], [2,3,4]],
    ],
  },
};

const markup = `
  <div class="explainer-head"><strong></strong><button type="button" class="explainer-play">Play walkthrough</button></div>
  <div class="explainer-map" aria-hidden="true"><canvas></canvas></div>
  <div class="explainer-steps" role="group" aria-label="Walkthrough steps"></div>
  <p class="explainer-description" aria-live="polite" aria-atomic="true"></p>`;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function mountExplainer(host) {
  const project = projects[host.dataset.explainer];
  const graphic = document.createElement('div');
  graphic.className = 'explainer';
  graphic.setAttribute('role', 'group');
  graphic.setAttribute('aria-label', project.title);
  graphic.style.setProperty('--signal', project.hue);
  graphic.innerHTML = markup;
  graphic.querySelector('strong').textContent = project.title;
  const map = graphic.querySelector('.explainer-map');
  const canvas = map.querySelector('canvas');
  const context = canvas.getContext('2d');
  const play = graphic.querySelector('.explainer-play');
  const description = graphic.querySelector('.explainer-description');
  const stepList = graphic.querySelector('.explainer-steps');
  const nodes = project.nodes.map(([label, x, y]) => {
    const node = document.createElement('span');
    node.className = 'explainer-node';
    node.style.left = x + '%';
    node.style.top = y + '%';
    node.textContent = label;
    map.append(node);
    return node;
  });

  let current = 0;
  let timer;
  let frame;
  let width = 0;
  let height = 0;
  let endpoints = [];
  const controls = project.steps.map(([label], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      stop();
      select(index);
    });
    stepList.append(button);
    return button;
  });

  function draw(progress = 1) {
    if (!context || !width || !height) return;
    const selected = project.steps[current][3];
    context.clearRect(0, 0, width, height);
    for (const active of [false, true]) {
      endpoints.forEach(([ax, ay, bx, by], index) => {
        if (selected.includes(index) !== active) return;
        context.strokeStyle = active ? project.hue : '#597696';
        context.lineWidth = active ? 2 : 1;
        context.beginPath();
        context.moveTo(ax, ay);
        const delay = selected.indexOf(index) * .17;
        const timing = active ? Math.max(0, Math.min(1, (progress - delay) / .66)) : 1;
        const eased = 1 - (1 - timing) ** 2;
        const tipX = ax + (bx - ax) * eased;
        const tipY = ay + (by - ay) * eased;
        context.lineTo(tipX, tipY);
        context.stroke();
        if (!active || timing === 0) return;

        const angle = Math.atan2(by - ay, bx - ax);
        context.beginPath();
        context.moveTo(tipX - 5 * Math.cos(angle - .52), tipY - 5 * Math.sin(angle - .52));
        context.lineTo(tipX, tipY);
        context.lineTo(tipX - 5 * Math.cos(angle + .52), tipY - 5 * Math.sin(angle + .52));
        context.stroke();

        if (timing <= 0 || timing >= 1) return;
        context.beginPath();
        context.arc(tipX, tipY, 3, 0, 2 * Math.PI);
        context.shadowBlur = 10;
        context.shadowColor = project.hue;
        context.fillStyle = '#fff';
        context.fill();
        context.shadowBlur = 0;
      });
    }
  }

  function select(index) {
    current = index;
    const [, copy, active] = project.steps[index];
    controls.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    nodes.forEach((node, i) => node.classList.toggle('is-active', active.includes(i)));
    description.textContent = copy;
    stepList.style.setProperty('--selected-step', index);
    description.getAnimations().forEach(animation => animation.cancel());
    if (!reducedMotion.matches) {
      description.animate([{opacity: .25, transform: 'translateY(5px)'}, {opacity: 1, transform: 'none'}], {duration: 280, easing: 'ease-out'});
    }
    cancelAnimationFrame(frame);
    draw(reducedMotion.matches ? 1 : 0);
    if (reducedMotion.matches) return;
    const started = performance.now();
    function animate(now) {
      const progress = Math.min((now - started) / 1100, 1);
      draw(progress);
      if (progress < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    play.textContent = 'Play walkthrough';
  }

  play.addEventListener('click', () => {
    if (timer) {
      stop();
      cancelAnimationFrame(frame);
      draw();
      return;
    }
    play.textContent = 'Stop walkthrough';
    function advance(index) {
      select(index);
      timer = setTimeout(() => {
        if (index + 1 < controls.length) advance(index + 1);
        else stop();
      }, 3300);
    }
    advance(0);
  });

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      draw();
    }
  });
  new ResizeObserver(([entry]) => {
    ({width, height} = entry.contentRect);
    if (!context || !width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    endpoints = project.edges.map(([from, to]) => {
      const [, x1, y1] = project.nodes[from];
      const [, x2, y2] = project.nodes[to];
      const ax = x1 * width / 100;
      const ay = y1 * height / 100;
      const bx = x2 * width / 100;
      const by = y2 * height / 100;
      const dx = bx - ax;
      const dy = by - ay;
      const start = Math.min(nodes[from].offsetWidth / (2 * Math.abs(dx)), nodes[from].offsetHeight / (2 * Math.abs(dy)), .45);
      const end = Math.min(nodes[to].offsetWidth / (2 * Math.abs(dx)), nodes[to].offsetHeight / (2 * Math.abs(dy)), .45);
      return [ax + dx * start, ay + dy * start, bx - dx * end, by - dy * end];
    });
    draw();
  }).observe(map);

  const disclosure = host.closest('.project-list > details');
  disclosure?.addEventListener('toggle', () => {
    if (disclosure.open) select(current);
    else {
      stop();
      cancelAnimationFrame(frame);
    }
  });
  host.replaceChildren(graphic);
  select(0);
}

document.querySelectorAll('[data-explainer]').forEach(mountExplainer);
