const axios = require('axios');
const URL_V3 = 'confidential';
const URL_V4 = 'another secret';
const token_hubspot = 'secret';

exports.main = async (context = {}) => {
    try {
        const ticket_id = context.parameters.ticketId;
        const deal_id = await getAssociations("tickets", "deals", ticket_id); // Se obtiene el deal de origen
        const deal_associations = await getAssociations("deals", "tickets", parseInt(deal_id)); // Se obtienen los tickets asociados al deal
        deal_associations.map(async element => {
            const ticket_phase = await getPropertiesValuesById(element, 'hs_pipeline_stage');
            if (ticket_phase.properties.hs_pipeline_stage == '1244608926') { // Etapa es "Seleccionada"
                console.log("Ticket " + element + " está seleccionado");
                const purchase_type = await getPropertiesValuesById(element, 'purchase_type');
                console.log("Purchase type ", purchase_type);
                const ticket_hash = await getPropertiesValuesById(element, getHashVar(purchase_type)); // Se obtiene la propiedad qué guarda las fases ya contestadas correctamente
                console.log("Ticket hash ", ticket_hash.properties);
                const ticket_hash_value = transformArrayToInt(ticket_hash.properties[getHashVar(purchase_type)].split(';'));
                console.log("Ticket hash value ", ticket_hash_value);
                const max_phase = Math.max(...ticket_hash_value);
                console.log("Max phase ", max_phase);
                const phases_config = getPhasesConfig(getHashVar(purchase_type));
                console.log("Configuración de fases ", phases_config, " para ", getHashVar(purchase_type));
                const phase_to_update = phases_config[max_phase];
                console.log("Phase to update ", phase_to_update);
                const update_ticket = await updateTicketPhase(element, phase_to_update);
                if (update_ticket) console.log("Respuesta de actualización de fase ", update_ticket);
            }
        });
        const update_selected_ticket = await updateTicketPhase(ticket_id, '1244608926');
        if (update_selected_ticket) console.log("Respuesta de actualización de fase ", update_selected_ticket);
        return;
    } catch (err) {
        console.error("Error en function:", err);
        return {
            "success": false,
            "message": "Error crítico al asociar ticket",
            "error": err.message
        }
    }
};

const transformArrayToInt = (array) => {
    return array.map(element => parseInt(element));
};

const getPhasesConfig = (hash) => {
    var phases_config = {};
    switch (hash) {
        case "nrfm_phases":
            phases_config = {
                1: '1205832489',// Ingreso de Solicitud 
                2: '1205832490', // Consulta
                3: '1205832492', // Condicionada
                4: '1205832493', // Autorizada
                5: '1205832494', // Desembolso
                6: '1244608926', // Seleccionadas
                7: '1205832495' // Rechazadas
            }
            break;
        default:
            break;
    }
    return phases_config;
};

const getHashVar = (purchase_type) => {
    switch (purchase_type) {
        case 'Credinissan':
            return 'nrfm_phases';
        case 'BBVA':
            return 'bbva_phases';
        case 'Banorte':
            return 'banorte_phases';
        default:
            return 'nrfm_phases';
    }
};

const updateTicketPhase = async (ticket_id, phase) => {
    const url_aux = `/objects/tickets/${ticket_id}`;
    return await patchRequest(URL_V3 + url_aux, token_hubspot, { properties: { hs_pipeline_stage: phase } });
}

const getAssociations = async (obj_type, to_obj_type, obj_id) => {
    const url_aux = `/objects/${obj_type}/${obj_id}/associations/${to_obj_type}`;
    const associations = await getRequest(URL_V4 + url_aux, token_hubspot);
    const associated_ids = associations.results.map(element => {
        return element.toObjectId;
    });
    return associated_ids;
};

const getPropertiesValuesById = async (id, propertiesTicket) => {
    // Get Properties V3
    const url_aux = `/objects/tickets/${id}?properties=${propertiesTicket}`;
    return await getRequest(URL_V3 + url_aux, token_hubspot);
};

const getRequest = async (url, app_token) => {
    return await axios.get(url, {
        headers: { Authorization: `Bearer ${app_token}` }
    }).then(r => r.data)
        .catch(e => {
            console.log("GET ERROR: ", e.message, e.response?.data);
            return null;
        });
};

const patchRequest = async (url, app_token, request_properties) => {
    return await axios.patch(url, request_properties, {
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${app_token}`
        }
    }).then(res => res)
        .catch(e => {
            console.log("PATCH Error ", e.message, e.response?.data);
            return null;
        });
}