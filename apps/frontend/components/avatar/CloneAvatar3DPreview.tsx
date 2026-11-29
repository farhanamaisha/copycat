"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import type { CloneAvatarConfig } from "@/types/clone-avatar";

const starShape = new THREE.Shape();
for (let point = 0; point < 10; point += 1) {
  const angle = Math.PI / 2 + (point * Math.PI) / 5;
  const radius = point % 2 === 0 ? 0.5 : 0.22;
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;
  if (point === 0) starShape.moveTo(x, y);
  else starShape.lineTo(x, y);
}
starShape.closePath();

const heartShape = new THREE.Shape();
heartShape.moveTo(0, -0.45);
heartShape.bezierCurveTo(-0.15, -0.3, -0.5, -0.05, -0.5, 0.2);
heartShape.bezierCurveTo(-0.5, 0.55, -0.05, 0.55, 0, 0.25);
heartShape.bezierCurveTo(0.05, 0.55, 0.5, 0.55, 0.5, 0.2);
heartShape.bezierCurveTo(0.5, -0.05, 0.15, -0.3, 0, -0.45);

function tube(points: [number, number, number][], radius = 0.012) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  return new THREE.TubeGeometry(curve, 16, radius, 6, false);
}

function CatEye({
  x,
  config,
}: {
  x: number;
  config: CloneAvatarConfig;
}) {
  const isWink = config.eyeStyle === "wink" && x > 0;
  const isClosed = isWink || config.eyeStyle === "sleepy" || config.expression === "sleepy";
  const pupilShape = config.eyeStyle === "star" ? starShape : heartShape;
  const pupilGeometry = useMemo(
    () =>
      new THREE.ExtrudeGeometry(pupilShape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.02,
        bevelThickness: 0.02,
      }),
    [pupilShape],
  );
  const closedEyeGeometry = useMemo(
    () => tube([[x - 0.12, 0.12, 0.77], [x, 0.07, 0.8], [x + 0.12, 0.12, 0.77]], 0.018),
    [x],
  );

  if (isClosed) {
    return (
      <mesh geometry={closedEyeGeometry}>
        <meshStandardMaterial color={config.eyeColor} />
      </mesh>
    );
  }

  if (config.eyeStyle === "star" || config.eyeStyle === "heart") {
    return (
      <mesh
        geometry={pupilGeometry}
        position={[x, 0.12, 0.78]}
        scale={0.28}
      >
        <meshStandardMaterial
          color={config.eyeColor}
          emissive={config.visualStyle === "cyber" ? config.eyeColor : "#000000"}
          emissiveIntensity={config.visualStyle === "cyber" ? 0.4 : 0}
          roughness={0.32}
        />
      </mesh>
    );
  }

  return (
    <group position={[x, 0.12, 0.69]}>
      <mesh scale={[1, config.eyeStyle === "serious" ? 0.82 : 1, 0.45]}>
        <sphereGeometry args={[0.145, 24, 20]} />
        <meshStandardMaterial color="#fffaf5" roughness={0.22} />
      </mesh>
      {config.eyeStyle !== "serious" && (
        <>
          <mesh position={[0.012, -0.005, 0.047]} scale={[1, 1, 0.55]}>
            <sphereGeometry args={[0.09, 24, 20]} />
            <meshStandardMaterial color={config.eyeColor} roughness={0.2} />
          </mesh>
          <mesh position={[0.018, -0.012, 0.09]} scale={[1, 1, 0.5]}>
            <sphereGeometry args={[0.045, 20, 16]} />
            <meshStandardMaterial color="#10131d" roughness={0.18} />
          </mesh>
          <mesh position={[-0.012, 0.035, 0.112]}>
            <sphereGeometry args={[0.024, 12, 12]} />
            <meshBasicMaterial color="white" />
          </mesh>
        </>
      )}
    </group>
  );
}

function CatAccessories({ config }: { config: CloneAvatarConfig }) {
  const frameColor = config.accessory === "sunglasses" ? "#151827" : "#e2e8f0";

  switch (config.accessory) {
    case "glasses":
    case "sunglasses":
      return (
        <group>
          {[-0.29, 0.29].map((x) => (
            <mesh key={x} position={[x, 0.12, 0.79]}>
              <torusGeometry args={[0.15, 0.018, 8, 28]} />
              <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.25} />
            </mesh>
          ))}
          <mesh position={[0, 0.12, 0.79]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.014, 0.014, 0.16, 8]} />
            <meshStandardMaterial color={frameColor} metalness={0.55} roughness={0.25} />
          </mesh>
          {config.accessory === "sunglasses" &&
            [-0.29, 0.29].map((x) => (
              <mesh key={`lens-${x}`} position={[x, 0.12, 0.765]} scale={[1, 1, 0.22]}>
                <sphereGeometry args={[0.125, 20, 16]} />
                <meshBasicMaterial color="#182033" transparent opacity={0.92} />
              </mesh>
            ))}
        </group>
      );
    case "headphones":
      return (
        <group>
          <mesh position={[0, 0.23, -0.02]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.69, 0.065, 12, 32, Math.PI]} />
            <meshStandardMaterial color={config.accentColor} metalness={0.45} roughness={0.3} />
          </mesh>
          {[-0.67, 0.67].map((x) => (
            <mesh key={x} position={[x, 0.05, 0.06]} scale={[0.16, 0.24, 0.12]}>
              <sphereGeometry args={[1, 24, 20]} />
              <meshStandardMaterial color={config.accentColor} metalness={0.3} roughness={0.35} />
            </mesh>
          ))}
        </group>
      );
    case "crown":
      return (
        <group position={[0, 0.88, 0.02]}>
          <mesh>
            <cylinderGeometry args={[0.34, 0.38, 0.14, 32]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.22} />
          </mesh>
          {[-0.23, 0, 0.23].map((x, index) => (
            <mesh key={x} position={[x, 0.14 + (index === 1 ? 0.08 : 0), 0]}>
              <coneGeometry args={[0.12, index === 1 ? 0.38 : 0.28, 8]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.22} />
            </mesh>
          ))}
        </group>
      );
    case "hat":
    case "beret":
      return (
        <group position={[0, 0.91, 0]}>
          {config.accessory === "hat" ? (
            <>
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.29, 0.33, 0.35, 24]} />
                <meshStandardMaterial color={config.accentColor} roughness={0.48} />
              </mesh>
              <mesh position={[0, -0.05, 0]}>
                <cylinderGeometry args={[0.48, 0.48, 0.07, 32]} />
                <meshStandardMaterial color={config.accentColor} roughness={0.48} />
              </mesh>
            </>
          ) : (
            <mesh scale={[0.48, 0.22, 0.38]}>
              <sphereGeometry args={[1, 32, 24]} />
              <meshStandardMaterial color={config.accentColor} roughness={0.5} />
            </mesh>
          )}
        </group>
      );
    case "bow":
      return (
        <group position={[0.44, 0.83, 0.12]}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.11, 0, 0]} rotation={[0, 0, side * 0.45]} scale={[0.2, 0.12, 0.08]}>
              <sphereGeometry args={[1, 20, 16]} />
              <meshStandardMaterial color={config.accentColor} roughness={0.35} />
            </mesh>
          ))}
          <mesh>
            <sphereGeometry args={[0.06, 16, 12]} />
            <meshStandardMaterial color={config.accentColor} roughness={0.3} />
          </mesh>
        </group>
      );
    case "halo":
      return (
        <mesh position={[0, 1.16, -0.02]} rotation={[0.18, 0, 0]}>
          <torusGeometry args={[0.34, 0.035, 8, 32]} />
          <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.5} metalness={0.55} />
        </mesh>
      );
    case "flower":
      return (
        <group position={[0.48, 0.78, 0.17]}>
          {Array.from({ length: 5 }, (_, index) => (
            <mesh
              key={index}
              position={[
                Math.cos((index * Math.PI * 2) / 5) * 0.09,
                Math.sin((index * Math.PI * 2) / 5) * 0.09,
                0,
              ]}
              scale={[0.075, 0.11, 0.055]}
            >
              <sphereGeometry args={[1, 16, 12]} />
              <meshStandardMaterial color={config.accentColor} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.05]}>
            <sphereGeometry args={[0.045, 16, 12]} />
            <meshStandardMaterial color="#fbbf24" roughness={0.32} />
          </mesh>
        </group>
      );
    case "ninja-mask":
      return (
        <mesh position={[0, -0.2, 0.72]} scale={[0.65, 0.22, 0.08]}>
          <sphereGeometry args={[1, 32, 20]} />
          <meshStandardMaterial color={config.accentColor} roughness={0.65} />
        </mesh>
      );
    case "space-helmet":
      return (
        <mesh position={[0, 0.04, 0]} scale={[1.14, 1.18, 0.85]}>
          <sphereGeometry args={[0.95, 40, 32]} />
          <meshPhysicalMaterial
            color={config.accentColor}
            transparent
            opacity={0.16}
            roughness={0.12}
            metalness={0.3}
            clearcoat={1}
          />
        </mesh>
      );
    case "scarf":
      return (
        <mesh position={[0, -0.78, 0.03]} scale={[0.64, 0.16, 0.4]}>
          <torusGeometry args={[0.7, 0.16, 12, 32]} />
          <meshStandardMaterial color={config.accentColor} roughness={0.55} />
        </mesh>
      );
    case "necklace":
      return (
        <mesh position={[0, -0.82, 0.08]} rotation={[0.25, 0, 0]} scale={[0.62, 0.3, 0.2]}>
          <torusGeometry args={[0.6, 0.025, 8, 32]} />
          <meshStandardMaterial color={config.accentColor} metalness={0.72} roughness={0.22} />
        </mesh>
      );
    case "tie":
      return (
        <mesh position={[0, -1.08, 0.35]} scale={[0.12, 0.28, 0.08]}>
          <coneGeometry args={[1, 1.8, 4]} />
          <meshStandardMaterial color={config.accentColor} roughness={0.4} />
        </mesh>
      );
    default:
      return null;
  }
}

function CatModel({ config }: { config: CloneAvatarConfig }) {
  const mouthLeft = useMemo(
    () =>
      tube(
        config.expression === "excited"
          ? [[0, -0.18, 0.79], [-0.08, -0.3, 0.8], [-0.02, -0.39, 0.79]]
          : [[0, -0.2, 0.79], [-0.07, -0.3, 0.8], [0, -0.34, 0.79]],
        0.015,
      ),
    [config.expression],
  );
  const mouthRight = useMemo(
    () =>
      tube(
        config.expression === "mischief" || config.expression === "confident"
          ? [[0, -0.2, 0.79], [0.08, -0.28, 0.8], [0.17, -0.25, 0.79]]
          : [[0, -0.34, 0.79], [0.07, -0.3, 0.8], [0, -0.2, 0.79]],
        0.015,
      ),
    [config.expression],
  );

  const shirtColor =
    config.clothing === "royal" ? "#fbbf24" : config.accentColor;
  const materialLook =
    config.visualStyle === "cyber"
      ? { metalness: 0.38, roughness: 0.24 }
      : config.visualStyle === "soft-cute"
        ? { metalness: 0, roughness: 0.72 }
        : { metalness: 0.08, roughness: 0.42 };

  return (
    <group position={[0, 0.02, 0]}>
      {config.clothing !== "none" && (
        <mesh position={[0, -0.88, -0.02]} scale={[0.68, 0.47, 0.48]} castShadow>
          <sphereGeometry args={[1, 36, 28]} />
          <meshStandardMaterial color={shirtColor} {...materialLook} />
        </mesh>
      )}
      {config.clothing === "hoodie" && (
        <mesh position={[0, -0.36, -0.38]} scale={[0.68, 0.7, 0.24]} castShadow>
          <sphereGeometry args={[1, 32, 24]} />
          <meshStandardMaterial color={shirtColor} {...materialLook} />
        </mesh>
      )}
      {config.clothing !== "none" && (
        <mesh position={[0, -0.6, 0.42]} rotation={[0.08, 0, 0]}>
          <torusGeometry args={[0.34, 0.055, 10, 32]} />
          <meshStandardMaterial color={config.accentColor} roughness={0.4} />
        </mesh>
      )}

      {config.earStyle === "rounded" ? (
        [-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.58, 0.74, 0]}
            scale={[0.3, 0.34, 0.24]}
            castShadow
          >
            <sphereGeometry args={[1, 28, 24]} />
            <meshStandardMaterial color={config.baseColor} {...materialLook} />
          </mesh>
        ))
      ) : (
        [-1, 1].map((side) => (
          <group key={side} position={[side * 0.57, 0.72, 0]} rotation={[0, 0, side * -0.12]}>
            <mesh castShadow>
              <coneGeometry args={[0.32, 0.78, config.earStyle === "fluffy" ? 8 : 5]} />
              <meshStandardMaterial color={config.baseColor} {...materialLook} />
            </mesh>
            <mesh position={[0, -0.03, 0.19]} scale={[0.56, 0.61, 0.22]}>
              <coneGeometry args={[0.32, 0.7, 5]} />
              <meshStandardMaterial color={config.accentColor} roughness={0.58} />
            </mesh>
          </group>
        ))
      )}

      <mesh position={[0, 0.02, 0]} scale={[1, 1.02, 0.78]} castShadow>
        <sphereGeometry args={[0.88, 48, 40]} />
        <meshStandardMaterial
          color={config.baseColor}
          {...materialLook}
          emissive={config.visualStyle === "cyber" ? config.accentColor : "#000000"}
          emissiveIntensity={config.visualStyle === "cyber" ? 0.08 : 0}
        />
      </mesh>

      {config.pattern === "dots" &&
        [-1, 0, 1].flatMap((row) =>
          [-1, 1].map((column) => (
            <mesh
              key={`${row}-${column}`}
              position={[column * 0.48, 0.38 - row * 0.22, 0.54]}
              scale={0.035}
            >
              <sphereGeometry args={[1, 12, 10]} />
              <meshStandardMaterial color={config.accentColor} />
            </mesh>
          )),
        )}

      {[-0.43, 0.43].map((x) => (
        <mesh key={x} position={[x, -0.2, 0.62]} scale={[0.22, 0.13, 0.1]}>
          <sphereGeometry args={[1, 24, 18]} />
          <meshStandardMaterial
            color={config.accentColor}
            transparent
            opacity={config.visualStyle === "soft-cute" ? 0.45 : 0.25}
            roughness={0.5}
          />
        </mesh>
      ))}

      <CatEye x={-0.29} config={config} />
      <CatEye x={0.29} config={config} />

      <mesh position={[0, -0.12, 0.76]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.075, 0.12, 3]} />
        <meshStandardMaterial color="#f49aac" roughness={0.32} />
      </mesh>
      <mesh position={[-0.105, -0.23, 0.72]} scale={[0.14, 0.09, 0.1]}>
        <sphereGeometry args={[1, 20, 16]} />
        <meshStandardMaterial color="#fff0eb" roughness={0.62} />
      </mesh>
      <mesh position={[0.105, -0.23, 0.72]} scale={[0.14, 0.09, 0.1]}>
        <sphereGeometry args={[1, 20, 16]} />
        <meshStandardMaterial color="#fff0eb" roughness={0.62} />
      </mesh>
      <mesh geometry={mouthLeft}>
        <meshStandardMaterial color="#5b3542" />
      </mesh>
      <mesh geometry={mouthRight}>
        <meshStandardMaterial color="#5b3542" />
      </mesh>

      {[-1, 1].flatMap((side) =>
        [-1, 0, 1].map((line) => (
          <mesh
            key={`${side}-${line}`}
            position={[side * 0.5, -0.19 + line * 0.07, 0.65]}
            rotation={[0, 0, side * (0.12 + line * 0.1)]}
          >
            <cylinderGeometry args={[0.006, 0.006, 0.38, 6]} />
            <meshStandardMaterial color="#fff5ee" transparent opacity={0.72} />
          </mesh>
        )),
      )}

      <CatAccessories config={config} />
    </group>
  );
}

export function CloneAvatar3DPreview({
  config,
}: {
  config: CloneAvatarConfig;
}) {
  return (
    <div
      role="img"
      aria-label={`Interactive 3D Clone avatar preview: ${config.avatarId}`}
      className="relative h-full w-full overflow-hidden rounded-2xl"
      style={{
        background:
          config.backgroundStyle === "dark"
            ? "radial-gradient(circle at 50% 40%, #22243d, #090a12 72%)"
            : config.backgroundStyle === "solid"
              ? config.baseColor
              : `radial-gradient(circle at 50% 40%, ${config.accentColor}35, #15152a 74%)`,
        touchAction: "none",
      }}
    >
      <Canvas
        camera={{ position: [0, 0.02, 4.1], fov: 36 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        fallback={<div className="p-4 text-xs text-white/50">3D preview unavailable.</div>}
      >
        <ambientLight intensity={1.15} />
        <directionalLight position={[3, 4, 5]} intensity={2.2} />
        <pointLight position={[-3, 1, 2]} color={config.accentColor} intensity={3} />
        <CatModel config={config} />
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI / 2 - 0.3}
          maxPolarAngle={Math.PI / 2 + 0.3}
        />
      </Canvas>
      <span className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[10px] text-white/45">
        Drag to rotate
      </span>
    </div>
  );
}
