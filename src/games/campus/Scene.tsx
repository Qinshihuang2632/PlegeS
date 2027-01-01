import * as THREE from "three";
import { useEffect, useRef } from "react";

export type Look = "写板书" | "要回头了" | "盯着你" | "后门有人" | "点名";
export default function Scene({ look, active }: { look: Look; active: boolean }) {
    const host = useRef<HTMLDivElement>(null);
    const state = useRef({ look, active });
    state.current = { look, active };
    useEffect(() => {
        const el = host.current!;
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true });
        } catch {
            return;
        }
        renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        el.prepend(renderer.domElement);
        const world = new THREE.Scene();
        world.background = new THREE.Color(0xf5e5c6);
        const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 40);
        const materials = new Map<number, THREE.MeshStandardMaterial>();
        const block = new THREE.BoxGeometry(),
            orb = new THREE.SphereGeometry(0.5, 24, 16);
        function part(
            parent: THREE.Object3D,
            c: number,
            x: number,
            y: number,
            z: number,
            w: number,
            h: number,
            d: number,
            round = false,
        ) {
            if (!materials.has(c)) materials.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.76 }));
            const mesh = new THREE.Mesh(round ? orb : block, materials.get(c));
            mesh.position.set(x, y, z);
            mesh.scale.set(w, h, d);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            parent.add(mesh);
            return mesh;
        }
        world.add(new THREE.HemisphereLight(0xfff7e8, 0xffe2bf, 1.8));
        const sun = new THREE.DirectionalLight(0xfff3d5, 2.1);
        sun.position.set(-4, 7, 3);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        world.add(sun);
        part(world, 0xe4d6b9, 0, -0.12, 0, 16, 0.2, 17);
        part(world, 0xfff1d9, 0, 2.4, -3, 16, 5, 0.15);
        part(world, 0x76a89d, 0, 0.6, -2.9, 16, 1.3, 0.12);
        part(world, 0x824e30, 0, 2.22, -2.8, 6.7, 2.62, 0.15);
        part(world, 0x155348, 0, 2.22, -2.68, 6.5, 2.42, 0.12);
        const board = document.createElement("canvas");
        board.width = 1024;
        board.height = 360;
        const ctx = board.getContext("2d")!;
        ctx.fillStyle = "#f3ffeb";
        ctx.font = "italic 50px Georgia";
        ctx.fillText("F = ma", 65, 110);
        ctx.fillText("v = v₀ + at", 65, 210);
        ctx.fillText("s = v₀t + ½at²", 65, 301);
        ctx.strokeStyle = "#fff9cb";
        ctx.lineWidth = 5;
        ctx.strokeRect(695, 117, 100, 85);
        ctx.beginPath();
        ctx.moveTo(595, 207);
        ctx.lineTo(945, 207);
        ctx.moveTo(745, 155);
        ctx.lineTo(887, 155);
        ctx.lineTo(868, 139);
        ctx.moveTo(887, 155);
        ctx.lineTo(868, 171);
        ctx.stroke();
        ctx.fillText("F", 873, 122);
        const texture = new THREE.CanvasTexture(board);
        texture.colorSpace = THREE.SRGBColorSpace;
        const chalk = new THREE.Mesh(
            new THREE.PlaneGeometry(6.25, 2.2),
            new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
        );
        chalk.position.set(0, 2.22, -2.59);
        world.add(chalk);
        const ink = 0x272639,
            wood = 0xc1804b,
            skin = 0xffb987;
        const teacher = new THREE.Group();
        world.add(teacher);
        teacher.position.set(0.18, 0, -1.38);
        const torso = new THREE.Group();
        teacher.add(torso);
        for (const side of [-1, 1]) {
            part(teacher, ink, 0.18 * side, 0.46, 0, 0.26, 0.9, 0.33);
            part(teacher, 0x373443, 0.18 * side, 0.09, 0, 0.31, 0.17, 0.43);
            part(torso, 0x34597b, 0.46 * side, 1.43, 0, 0.22, 0.8, 0.3, true);
        }
        part(torso, 0x34597b, 0, 1.28, 0, 0.86, 1.08, 0.58, true);
        part(torso, 0xffd898, 0, 1.46, 0.28, 0.12, 0.43, 0.07);
        part(torso, skin, 0, 2, 0, 0.97, 1, 0.88, true);
        part(torso, ink, 0, 2.28, -0.075, 1.05, 0.65, 0.98, true);
        part(torso, ink, 0, 2, -0.21, 1, 1, 0.69, true);
        for (const side of [-1, 1]) {
            part(torso, ink, side * 0.19, 2.01, 0.421, 0.34, 0.25, 0.08, true);
            part(torso, 0xfffbf0, side * 0.19, 2.01, 0.445, 0.28, 0.18, 0.06, true);
            part(torso, ink, side * 0.19, 2.01, 0.471, 0.068, 0.1, 0.03, true);
            part(torso, skin, side * 0.47, 1.94, 0, 0.17, 0.23, 0.18, true);
        }
        part(torso, ink, 0, 1.825, 0.42, 0.19, 0.033, 0.03);
        const arm = part(torso, skin, -0.54, 1.76, 0.17, 0.18, 0.74, 0.22, true);
        arm.rotation.z = 0.4;
        for (const z of [0.45, 2.2])
            for (const x of [-2.15, 2.15]) {
                part(world, wood, x, 0.8, z, 1.85, 0.15, 0.92);
                for (const side of [-1, 1]) part(world, 0x454952, x + side * 0.72, 0.38, z, 0.09, 0.8, 0.65);
                part(world, 0xfdf4df, x, 0.91, z, 0.75, 0.06, 0.55);
                part(world, 0x586982, x, 0.92, z + 0.55, 0.82, 0.85, 0.52, true);
                part(world, ink, x, 1.52, z + 0.54, 0.76, 0.79, 0.74, true);
            }
        part(world, wood, 0, 0.64, 3.8, 6, 0.2, 1.85);
        part(world, 0xfff9e3, 0, 0.78, 3.34, 1.78, 0.09, 1.0).rotation.y = 0.1;
        part(world, 0x31354c, 0, 0.83, 3.34, 0.02, 0.013, 0.95).rotation.y = 0.1;
        part(world, 0xcd493a, -1.2, 0.87, 3.22, 0.065, 0.08, 0.8).rotation.y = -0.36;
        const note = part(world, 0xffdb6e, 0.6, 0.85, 3.26, 0.66, 0.04, 0.53);
        function resize() {
            const w = el.clientWidth,
                h = el.clientHeight;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        }
        const observer = new ResizeObserver(resize);
        observer.observe(el);
        resize();
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        torso.rotation.y = Math.PI;
        let frame = 0;
        function animate(t: number) {
            const { look, active } = state.current;
            const target = look === "写板书" ? Math.PI : look === "要回头了" ? 1.55 : 0;
            torso.rotation.y += (target - torso.rotation.y) * (reduced ? 1 : 0.16);
            if (!reduced) arm.rotation.z = 0.55 + 0.25 * Math.sin(t * 0.009);
            note.position.y += ((active ? 1.2 : 0.85) - note.position.y) * 0.2;
            note.rotation.x = active ? 0.76 : 0;
            camera.position.set(0, 2.07, 6.4);
            camera.lookAt(0, 1.32, -1.4);
            renderer.render(world, camera);
            frame = requestAnimationFrame(animate);
        }
        animate(0);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            materials.forEach((m) => m.dispose());
            block.dispose();
            orb.dispose();
            texture.dispose();
            chalk.geometry.dispose();
            chalk.material.dispose();
            sun.shadow.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, []);
    return (
        <div className="scene" ref={host}>
            <span className="desk-label">{look}</span>
        </div>
    );
}
