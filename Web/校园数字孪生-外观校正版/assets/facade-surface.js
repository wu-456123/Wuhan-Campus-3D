'use strict';

function applyFacadeSurface(shader) {
  shader.vertexShader = `attribute float facadeKind;
    varying float vFacadeKind;
    varying vec3 vFacadePoint;
  ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vFacadeKind = facadeKind;
    vFacadePoint = position;
  `);

  shader.fragmentShader = `varying float vFacadeKind;
    varying vec3 vFacadePoint;
  ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float glass = 1. - step(.25, abs(vFacadeKind - 1.));
    float metal = 1. - step(.25, abs(vFacadeKind - 2.));
    float fresnel = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
    totalEmissiveRadiance += glass * vec3(.114, .153, .193) * (.15 + fresnel * .7);
    vec3 footprint = fwidth(vFacadePoint);
    float textureDistance = 1. - smoothstep(.019, .087, length(footprint));
    float grain = sin(dot(vFacadePoint, vec3(98.1, 8.1, 141.7)))
                * sin(dot(vFacadePoint, vec3(-105.2, 155.7, 64.5)));
    diffuseColor.rgb *= 1. + step(2.75, vFacadeKind) * grain * textureDistance * .034;
  `).replace('#include <lights_phong_fragment>', `#include <lights_phong_fragment>
    material.specularColor = mix(material.specularColor, vec3(.13, .16, .18), glass * .73 + metal * .49);
    material.specularShininess = mix(material.specularShininess, 64., glass * .88 + metal * .4);
  `);
}
