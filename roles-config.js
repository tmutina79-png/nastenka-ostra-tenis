// roles-config.js - Konfigurace hierarchie rolí a pozic

/**
 * Struktura rolí v aplikaci
 * 
 * Každá hlavní sekce může mít podřízené pozice.
 * Formát: "Hlavní sekce - Podřízená pozice"
 */

const ROLES = {
  // Vedení - hlavní sekce pro management
  VEDENI: {
    main: 'Vedení',
    subordinates: [
      'Vedení - Kobřík',
      'Vedení - Oski'
    ],
    icon: '👔',
    description: 'Management a vedoucí pozice'
  },
  
  // Recepce - hlavní sekce pro recepcí
  RECEPCE: {
    main: 'Recepce',
    subordinates: [
      'Recepce - Podřízená 1',
      'Recepce - Podřízená 2'
    ],
    icon: '📞',
    description: 'Recepční služby a zákaznická podpora'
  },
  
  // Trenér - hlavní sekce (zatím bez podřízených)
  TRENER: {
    main: 'Trenér',
    subordinates: [],
    icon: '🎓',
    description: 'Trenérské pozice'
  },
  
  // Správa - hlavní sekce (zatím bez podřízených)
  SPRAVA: {
    main: 'Správa',
    subordinates: [],
    icon: '⚙️',
    description: 'Technická správa a údržba'
  },
  
  // Úklid - hlavní sekce (zatím bez podřízených)
  UKLID: {
    main: 'Úklid',
    subordinates: [],
    icon: '🧹',
    description: 'Úklidové služby'
  }
};

/**
 * Získat všechny možné hodnoty pro přiřazení úkolu
 * @returns {Array<{value: string, label: string, isSubordinate: boolean}>}
 */
function getAllRoleOptions() {
  const options = [];
  
  Object.values(ROLES).forEach(role => {
    // Přidat hlavní sekci
    options.push({
      value: role.main,
      label: `${role.icon} ${role.main}`,
      isSubordinate: false,
      description: role.description
    });
    
    // Přidat podřízené pozice
    role.subordinates.forEach(subordinate => {
      options.push({
        value: subordinate,
        label: `  └─ ${subordinate}`,
        isSubordinate: true,
        parentRole: role.main
      });
    });
  });
  
  return options;
}

/**
 * Zjistit, zda je hodnota podřízená pozice
 * @param {string} assignedTo 
 * @returns {boolean}
 */
function isSubordinate(assignedTo) {
  if (!assignedTo) return false;
  return assignedTo.includes(' - ');
}

/**
 * Získat hlavní sekci z přiřazení
 * @param {string} assignedTo 
 * @returns {string}
 */
function getMainRole(assignedTo) {
  if (!assignedTo) return null;
  
  // Pokud je to podřízená pozice, vrátit hlavní sekci
  if (assignedTo.includes(' - ')) {
    return assignedTo.split(' - ')[0];
  }
  
  // Jinak vrátit samotnou hodnotu
  return assignedTo;
}

/**
 * Zjistit, zda úkol patří pod Vedení (včetně podřízených)
 * @param {string} assignedTo 
 * @returns {boolean}
 */
function isVedeniTask(assignedTo) {
  if (!assignedTo) return false;
  return assignedTo.startsWith('Vedení');
}

/**
 * Zjistit, zda úkol patří pod Recepci (včetně podřízených)
 * @param {string} assignedTo 
 * @returns {boolean}
 */
function isRecepceTask(assignedTo) {
  if (!assignedTo) return false;
  return assignedTo.startsWith('Recepce');
}

/**
 * Získat všechny úkoly pro zaměstnance (bez Vedení)
 * @returns {Array<string>}
 */
function getEmployeeRoles() {
  return Object.values(ROLES)
    .filter(role => role.main !== 'Vedení')
    .map(role => role.main);
}

module.exports = {
  ROLES,
  getAllRoleOptions,
  isSubordinate,
  getMainRole,
  isVedeniTask,
  isRecepceTask,
  getEmployeeRoles
};
