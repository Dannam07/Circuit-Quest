document.addEventListener('DOMContentLoaded', () => {
    // --- DRAG AND DROP ---
    const components = document.querySelectorAll('.component');
    let draggedElement = null;
    let offsetX = 0, offsetY = 0;

    components.forEach(comp => {
        comp.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('terminal')) return;
            draggedElement = comp;
            const rect = comp.getBoundingClientRect();
            const workspaceRect = document.getElementById('workspace').getBoundingClientRect();
            offsetX = e.clientX - rect.left;
            offsetY = e.clientY - rect.top;
            
            components.forEach(c => c.style.zIndex = '2');
            comp.style.zIndex = '3';
        });
    });

    document.addEventListener('mousemove', (e) => {
        if (draggedElement) {
            const workspaceRect = document.getElementById('workspace').getBoundingClientRect();
            let newX = e.clientX - workspaceRect.left - offsetX;
            let newY = e.clientY - workspaceRect.top - offsetY;

            newX = Math.max(0, Math.min(newX, workspaceRect.width - draggedElement.offsetWidth));
            newY = Math.max(0, Math.min(newY, workspaceRect.height - draggedElement.offsetHeight));

            draggedElement.style.left = `${newX}px`;
            draggedElement.style.top = `${newY}px`;
            
            updateWires();
        }
    });

    document.addEventListener('mouseup', () => {
        draggedElement = null;
    });

    // --- WIRING SYSTEM ---
    const terminals = document.querySelectorAll('.terminal');
    const svgLayer = document.getElementById('wire-layer');
    let activeTerminal = null;
    let wires = [];
    let tempWire = null;

    terminals.forEach(term => {
        term.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            startWiring(term);
        });
        term.addEventListener('mouseup', (e) => {
            e.stopPropagation();
            finishWiring(term);
        });
    });

    document.addEventListener('mousemove', (e) => {
        if (activeTerminal && tempWire) {
            const workspaceRect = document.getElementById('workspace').getBoundingClientRect();
            const startRect = activeTerminal.getBoundingClientRect();
            
            const startX = startRect.left - workspaceRect.left + startRect.width / 2;
            const startY = startRect.top - workspaceRect.top + startRect.height / 2;
            
            const endX = e.clientX - workspaceRect.left;
            const endY = e.clientY - workspaceRect.top;

            tempWire.setAttribute('d', getBezierPath(startX, startY, endX, endY));
        }
    });

    document.addEventListener('mouseup', (e) => {
        if (activeTerminal) {
            if (!e.target.classList.contains('terminal')) {
                if (tempWire) tempWire.remove();
                activeTerminal.classList.remove('active');
            }
            activeTerminal = null;
            tempWire = null;
        }
    });

    function startWiring(terminal) {
        if (activeTerminal) return;
        activeTerminal = terminal;
        terminal.classList.add('active');

        tempWire = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        tempWire.classList.add('wire-path');
        svgLayer.appendChild(tempWire);
    }

    function finishWiring(terminal) {
        if (!activeTerminal || activeTerminal === terminal) return;
        if (activeTerminal.dataset.comp === terminal.dataset.comp) {
            if(tempWire) tempWire.remove();
            activeTerminal.classList.remove('active');
            activeTerminal = null;
            return;
        }

        const wire = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        wire.classList.add('wire-path');
        wire.dataset.start = activeTerminal.dataset.id;
        wire.dataset.end = terminal.dataset.id;
        svgLayer.appendChild(wire);

        wires.push({ startId: activeTerminal.dataset.id, endId: terminal.dataset.id, element: wire });

        activeTerminal.classList.remove('active');
        if(tempWire) tempWire.remove();
        activeTerminal = null;
        updateWires();
    }

    function updateWires() {
        const workspaceRect = document.getElementById('workspace').getBoundingClientRect();

        wires.forEach(wire => {
            const startNode = document.querySelector(`.terminal[data-id="${wire.startId}"]`);
            const endNode = document.querySelector(`.terminal[data-id="${wire.endId}"]`);

            if (startNode && endNode) {
                const startRect = startNode.getBoundingClientRect();
                const endRect = endNode.getBoundingClientRect();

                const startX = startRect.left - workspaceRect.left + startRect.width / 2;
                const startY = startRect.top - workspaceRect.top + startRect.height / 2;
                const endX = endRect.left - workspaceRect.left + endRect.width / 2;
                const endY = endRect.top - workspaceRect.top + endRect.height / 2;

                wire.element.setAttribute('d', getBezierPath(startX, startY, endX, endY));
            }
        });
    }

    function getBezierPath(x1, y1, x2, y2) {
        const dx = Math.abs(x1 - x2) * 0.5;
        // Allows lines to curve nicely
        return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    }

    // --- LOGIC / VALIDATION ---
    const btnSimulate = document.getElementById('btn-simulate');
    const btnReset = document.getElementById('btn-reset');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const modalBtn = document.getElementById('modal-btn');
    const modal = document.querySelector('.modal');
    const ledBulb = document.getElementById('led-bulb');

    function showModal(title, msg, type) {
        modalTitle.textContent = title;
        modalMessage.textContent = msg;
        modal.className = `modal ${type}`;
        modalOverlay.classList.remove('hidden');
    }

    btnReset.addEventListener('click', () => {
        wires.forEach(w => w.element.remove());
        wires = [];
        ledBulb.classList.remove('on');
        
        document.getElementById('comp-battery').style.left = '100px';
        document.getElementById('comp-battery').style.top = '250px';
        document.getElementById('comp-resistor').style.left = '300px';
        document.getElementById('comp-resistor').style.top = '150px';
        document.getElementById('comp-switch').style.left = '550px';
        document.getElementById('comp-switch').style.top = '150px';
        document.getElementById('comp-led').style.left = '750px';
        document.getElementById('comp-led').style.top = '250px';
        
        updateWires();
    });

    btnSimulate.addEventListener('click', () => {
        ledBulb.classList.remove('on');
        
        if (wires.length === 0) {
            showModal('Conecta los componentes', 'Usa el cursor para arrastrar cables de terminal a terminal.', 'warning');
            return;
        }

        let connections = {};
        wires.forEach(w => {
            if(!connections[w.startId]) connections[w.startId] = [];
            if(!connections[w.endId]) connections[w.endId] = [];
            connections[w.startId].push(w.endId);
            connections[w.endId].push(w.startId);
        });

        // Simple BFS checking if we can reach batt-in from batt-out
        let queue = ['batt-out'];
        let visited = new Set(['batt-out']);
        let componentsInPath = new Set(['battery']);
        let loopFound = false;

        while(queue.length > 0) {
            let curr = queue.shift();
            
            if (curr === 'batt-in') {
                loopFound = true;
                break;
            }

            let compNode = document.querySelector(`.terminal[data-id="${curr}"]`);
            if (compNode) {
                let comp = compNode.dataset.comp;
                componentsInPath.add(comp);
                
                let otherTerminalId = null;
                if (comp !== 'battery') {
                    if (curr.endsWith('-in')) otherTerminalId = curr.replace('-in', '-out');
                    else if (curr.endsWith('-out')) otherTerminalId = curr.replace('-out', '-in');
                }

                if (otherTerminalId && !visited.has(otherTerminalId)) {
                    visited.add(otherTerminalId);
                    queue.push(otherTerminalId);
                }
            }

            let connectedNodes = connections[curr] || [];
            for (let nextNode of connectedNodes) {
                if (!visited.has(nextNode)) {
                    visited.add(nextNode);
                    queue.push(nextNode);
                }
            }
        }

        if (loopFound) {
            if (!componentsInPath.has('resistor')) {
                showModal('¡Peligro!', 'El LED se ha fundido. Falta una resistencia para limitar la corriente.', 'error');
            } else if (!componentsInPath.has('led')) {
                showModal('Cortocircuito', 'La corriente va directo de lado a lado. ¡Es un cortocircuito!', 'error');
            } else if (!componentsInPath.has('switch')) {
                showModal('Advertencia', 'El circuito funciona pero deberías usar un interruptor para controlarlo.', 'warning');
                ledBulb.classList.add('on');
            } else {
                ledBulb.classList.add('on');
                showModal('¡Correcto!', '¡El circuito es válido y el LED se ha encendido perfectamente!', 'success');
            }
        } else {
             showModal('Circuito Incompleto', 'La corriente no puede fluir. Asegúrate de cerrar el circuito formando un anillo.', 'warning');
        }
    });

    setTimeout(updateWires, 100);
});
